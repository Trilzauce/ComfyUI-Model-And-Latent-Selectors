import { app } from "../../scripts/app.js";

const NODE_NAMES = new Set(["DiffusionModelInputSelector"]);
const pendingInputUpdates = new WeakSet();

function modelInputs(node) {
    return node.inputs.filter((input) => /^input_model_\d+$/i.test(input.name));
}

function modelInputName(index) {
    return `input_model_${index}`;
}

function clipInputName(index) {
    return `input_clip_${index}`;
}

function getInputLink(node, input, slot) {
    const link = node.graph ? node.getInputLink?.(slot) : null;
    if (link) {
        return link;
    }

    const linkId = input.link;
    if (linkId == null) {
        return null;
    }
    const links = node.graph?.links;
    return links?.get ? links.get(linkId) : links?.[linkId];
}

function updateLinkTargetSlot(link, slot) {
    if (Array.isArray(link)) {
        link[4] = slot;
    } else if (link && "target_slot" in link) {
        link.target_slot = slot;
    } else if (link && "targetSlot" in link) {
        link.targetSlot = slot;
    }
}

function moveInputLinks(node, linkedInputs) {
    const occupied = new Map(
        linkedInputs.map((entry) => [entry.slot, entry]),
    );
    const pending = linkedInputs.filter((entry) => entry.slot !== entry.targetSlot);
    let temporarySlot = Math.max(
        node.inputs.length,
        ...linkedInputs.map((entry) => entry.slot),
        ...linkedInputs.map((entry) => entry.targetSlot),
    );

    while (pending.length > 0) {
        const movableIndex = pending.findIndex(
            (entry) => !occupied.has(entry.targetSlot),
        );
        if (movableIndex >= 0) {
            const [entry] = pending.splice(movableIndex, 1);
            updateLinkTargetSlot(entry.link, entry.targetSlot);
            occupied.delete(entry.slot);
            occupied.set(entry.targetSlot, entry);
            entry.slot = entry.targetSlot;
            continue;
        }

        const entry = pending[0];
        temporarySlot += 1;
        updateLinkTargetSlot(entry.link, temporarySlot);
        occupied.delete(entry.slot);
        occupied.set(temporarySlot, entry);
        entry.slot = temporarySlot;
    }
}

function reorderInputs(node) {
    node.inputs.forEach((input) => {
        if (/^input_model_\d+$/i.test(input.name)) {
            input.label = "Model";
        } else if (/^input_clip_\d+$/i.test(input.name)) {
            input.label = "Clip";
        } else if (input.name.toLowerCase() === "shared_clip") {
            input.label = "SHARED CLIP";
        }
    });
    const category = (input) => {
        if (/^input_model_\d+$/i.test(input.name)) {
            return 0;
        }
        if (/^input_clip_\d+$/i.test(input.name)) {
            return 1;
        }
        if (input.name.toLowerCase() === "shared_clip") {
            return 2;
        }
        return 3;
    };
    const previousSlots = new Map(node.inputs.map((input, index) => [input, index]));
    const ordered = [...node.inputs].sort((a, b) => {
        const categoryDifference = category(a) - category(b);
        if (categoryDifference !== 0) {
            return categoryDifference;
        }
        const indexA = Number(a.name.match(/\d+$/)?.[0] || 0);
        const indexB = Number(b.name.match(/\d+$/)?.[0] || 0);
        return indexA - indexB || previousSlots.get(a) - previousSlots.get(b);
    });

    const targetSlots = new Map(ordered.map((input, slot) => [input, slot]));
    const linkedInputs = node.inputs.flatMap((input, slot) => {
        const link = getInputLink(node, input, slot);
        return link ? [{ input, link, slot, targetSlot: targetSlots.get(input) }] : [];
    });
    node.inputs.splice(0, node.inputs.length, ...ordered);
    moveInputLinks(node, linkedInputs);
}

function individualClipsEnabled(node) {
    return node.properties?.individual_clips_enabled !== false;
}

function updateIndividualClipToggle(node) {
    const widget = node.widgets?.find(
        (item) =>
            item.name === "Remove individual CLIPs" ||
            item.name === "Re-add optional individual CLIP",
    );
    if (widget) {
        widget.name = individualClipsEnabled(node)
            ? "Remove individual CLIPs"
            : "Re-add optional individual CLIP";
    }
}

function compactInputs(node) {
    const inputs = modelInputs(node);
    const renamed = new Map();

    inputs.forEach((input, index) => {
        const oldName = input.name.toLowerCase();
        const oldIndex = Number(oldName.match(/\d+$/)[0]);
        const newIndex = index + 1;
        renamed.set(oldName, modelInputName(newIndex));
        input.name = `__model_input_${newIndex}`;
        const clipInput = node.inputs.find((candidate) => candidate.name.toLowerCase() === clipInputName(oldIndex));
        if (clipInput) {
            clipInput.name = `__clip_input_${newIndex}`;
        }
    });

    inputs.forEach((input, index) => {
        const newIndex = index + 1;
        input.name = modelInputName(newIndex);
        const clipInput = node.inputs.find((candidate) => candidate.name === `__clip_input_${newIndex}`);
        if (clipInput) {
            clipInput.name = clipInputName(newIndex);
        }
    });
    reorderInputs(node);

    const widget = node.widgets?.find((item) => item.name === "selection");
    const oldValue = widget?.value?.toLowerCase?.();
    if (widget && oldValue && renamed.has(oldValue)) {
        widget.value = renamed.get(oldValue);
    }
}

function sourceLabel(node, input) {
    if (input.link == null) {
        return null;
    }

    const links = node.graph?.links;
    const link = links?.get ? links.get(input.link) : links?.[input.link];
    const sourceId = Array.isArray(link) ? link[1] : link?.origin_id ?? link?.originId;
    const sourceSlot = Array.isArray(link) ? link[2] : link?.origin_slot ?? link?.originSlot;
    const source = sourceId === undefined ? null : node.graph.getNodeById(sourceId);
    if (!source) {
        return null;
    }

    const output = source.outputs?.[sourceSlot];
    return output?.label || source.title || source.getTitle?.() || source.comfyClass || source.type;
}

function ensureSelectionWidget(node) {
    const existingWidget = node.widgets?.find((item) => item.name === "selection");
    if (!existingWidget || existingWidget.type === "combo") {
        return existingWidget;
    }

    const widgetIndex = node.widgets.indexOf(existingWidget);
    const savedValue = existingWidget.value;
    node.removeWidget(existingWidget);
    const comboWidget = node.addWidget(
        "combo",
        "selection",
        savedValue ?? modelInputName(1),
        null,
        { values: [modelInputName(1)] },
    );
    node.widgets.splice(node.widgets.indexOf(comboWidget), 1);
    node.widgets.splice(widgetIndex, 0, comboWidget);
    return comboWidget;
}

function updateRemoval(node) {
    const widget = node.widgets?.find((item) => item.name === "remove_input");
    if (!widget) {
        return;
    }

    const removable = modelInputs(node).filter(
        (input) => input.name.toLowerCase() !== modelInputName(1) && input.link != null,
    );
    const values = removable.map((input) => input.name.toLowerCase());
    const labels = Object.fromEntries(
        removable.map((input) => [input.name.toLowerCase(), sourceLabel(node, input) || input.name]),
    );
    widget.options.values = values;
    widget.options.getOptionLabel = (value) => labels[value] || String(value);
    widget.value = values.includes(widget.value) ? widget.value : values[0] || "";
    widget.disabled = values.length === 0;
}

function updateSelection(node) {
    const widget = ensureSelectionWidget(node);
    if (!widget) {
        return;
    }

    const connected = modelInputs(node)
        .map((input) => ({ value: input.name.toLowerCase(), label: sourceLabel(node, input) }))
        .filter((item) => item.label);
    const values = connected.map((item) => item.value);
    const labels = Object.fromEntries(connected.map((item) => [item.value, item.label]));
    const previous = widget.value;

    widget.options.values = values;
    widget.options.getOptionLabel = (value) => labels[value] || String(value);
    const legacyMatch = typeof previous === "string" ? previous.match(/\((?:input_)?model_(\d+)\)$/i) : null;
    const legacyValue = legacyMatch ? modelInputName(Number(legacyMatch[1])) : previous;
    const indexedValue = typeof legacyValue === "number" ? values[legacyValue] : legacyValue;
    widget.value = values.includes(indexedValue) ? indexedValue : values[0] || modelInputName(1);
    updateRemoval(node);
    node.setDirtyCanvas(true, true);
}

function scheduleInputUpdate(node) {
    if (pendingInputUpdates.has(node)) {
        return;
    }

    pendingInputUpdates.add(node);
    queueMicrotask(() => {
        pendingInputUpdates.delete(node);
        ensureTrailingInputs(node);
        updateIndividualClipToggle(node);
        updateSelection(node);
    });
}

function ensureTrailingInputs(node) {
    compactInputs(node);
    const models = modelInputs(node);
    if (models.length === 0) {
        node.addInput(modelInputName(1), "MODEL");
        if (individualClipsEnabled(node)) {
            node.addInput(clipInputName(1), "CLIP");
        }
        reorderInputs(node);
        return;
    }

    while (modelInputs(node).length > 1) {
        const modelsNow = modelInputs(node);
        const trailing = modelsNow.at(-1);
        const index = Number(trailing.name.match(/\d+$/)[0]);
        const pairedClip = node.inputs.find((input) => input.name === clipInputName(index));
        if (trailing.link !== null || pairedClip?.link != null) {
            break;
        }
        if (pairedClip) {
            node.removeInput(node.inputs.indexOf(pairedClip));
        }
        node.removeInput(node.inputs.indexOf(trailing));
    }

    const lastModel = modelInputs(node).at(-1);
    const lastIndex = Number(lastModel.name.match(/\d+$/)[0]);
    const lastClip = node.inputs.find((input) => input.name === clipInputName(lastIndex));
    if (lastModel.link !== null || lastClip?.link != null) {
        const nextIndex = modelInputs(node).length + 1;
        node.addInput(modelInputName(nextIndex), "MODEL");
        if (individualClipsEnabled(node)) {
            node.addInput(clipInputName(nextIndex), "CLIP");
        }
    }
    reorderInputs(node);
}

app.registerExtension({
    name: "Comfy.DiffusionModelInputSelector",

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (!NODE_NAMES.has(nodeData.name)) {
            return;
        }

        const originalCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            originalCreated?.apply(this, arguments);
            this.addWidget("button", "Add model input", null, () => {
                compactInputs(this);
                const nextIndex = modelInputs(this).length + 1;
                this.addInput(modelInputName(nextIndex), "MODEL");
                if (individualClipsEnabled(this)) {
                    this.addInput(clipInputName(nextIndex), "CLIP");
                }
                reorderInputs(this);
                updateSelection(this);
                this.setDirtyCanvas(true, true);
            });
            this.addWidget("combo", "remove_input", "", null, { values: [] });
            this.addWidget("button", "Remove model input", null, () => {
                const removeWidget = this.widgets.find((item) => item.name === "remove_input");
                const inputNameToRemove = removeWidget?.value;
                if (!inputNameToRemove || inputNameToRemove === modelInputName(1)) {
                    return;
                }

                const inputIndexToRemove = this.findInputSlot(inputNameToRemove);
                if (inputIndexToRemove > 0) {
                    const modelInput = this.inputs[inputIndexToRemove];
                    const modelIndex = Number(modelInput.name.match(/\d+$/)[0]);
                    const clipIndex = this.findInputSlot(clipInputName(modelIndex));
                    if (modelInput.link !== null) {
                        this.disconnectInput(inputIndexToRemove, true);
                    }
                    if (clipIndex >= 0 && this.inputs[clipIndex].link !== null) {
                        this.disconnectInput(clipIndex, true);
                    }
                    this.removeInput(Math.max(inputIndexToRemove, clipIndex));
                    if (clipIndex >= 0) {
                        this.removeInput(Math.min(inputIndexToRemove, clipIndex));
                    }
                    ensureTrailingInputs(this);
                    updateSelection(this);
                    this.setDirtyCanvas(true, true);
                }
            });
            this.properties ??= {};
            this.properties.individual_clips_enabled ??= true;
            this.addWidget("button", "Remove individual CLIPs", null, () => {
                const removingIndividualClips = individualClipsEnabled(this);
                if (removingIndividualClips) {
                    const confirmed = globalThis.confirm(
                        "All individual CLIP inputs will be disconnected and only the shared input will remain. Continue?",
                    );
                    if (!confirmed) {
                        return;
                    }

                    this.properties.individual_clips_enabled = false;
                    const clipInputs = this.inputs
                        .map((input, index) => ({ input, index }))
                        .filter(({ input }) => /^input_clip_\d+$/i.test(input.name))
                        .reverse();
                    for (const { input } of clipInputs) {
                        const slot = this.inputs.indexOf(input);
                        if (input.link !== null) {
                            this.disconnectInput(slot, true);
                        }
                        const currentSlot = this.inputs.indexOf(input);
                        if (currentSlot >= 0) {
                            this.removeInput(currentSlot);
                        }
                    }
                } else {
                    this.properties.individual_clips_enabled = true;
                    for (const model of modelInputs(this)) {
                        const index = Number(model.name.match(/\d+$/)[0]);
                        if (!this.inputs.some((input) => input.name === clipInputName(index))) {
                            this.addInput(clipInputName(index), "CLIP");
                        }
                    }
                }
                ensureTrailingInputs(this);
                reorderInputs(this);
                updateIndividualClipToggle(this);
                updateSelection(this);
                if (removingIndividualClips) {
                    this.setSize(this.computeSize());
                }
                this.setDirtyCanvas(true, true);
            });
            ensureTrailingInputs(this);
            updateIndividualClipToggle(this);
            updateSelection(this);
        };

        const originalConnectionChange = nodeType.prototype.onConnectionsChange;
        nodeType.prototype.onConnectionsChange = function () {
            originalConnectionChange?.apply(this, arguments);
            scheduleInputUpdate(this);
        };

        const originalConfigure = nodeType.prototype.onConfigure;
        nodeType.prototype.onConfigure = function () {
            originalConfigure?.apply(this, arguments);
            let modelIndex = 0;
            for (const input of this.inputs) {
                if (/^(?:input_)?model_/i.test(input.name) || input.type === "MODEL") {
                    const oldIndex = input.name.match(/\d+$/)?.[0];
                    input.name = modelInputName(++modelIndex);
                    const pairedClip = this.inputs.find(
                        (candidate) => candidate.name === clipInputName(Number(oldIndex)),
                    );
                    if (pairedClip) {
                        pairedClip.name = clipInputName(modelIndex);
                    }
                }
            }
            this.properties ??= {};
            this.properties.individual_clips_enabled ??= true;
            if (!individualClipsEnabled(this)) {
                for (let index = this.inputs.length - 1; index >= 0; index -= 1) {
                    if (/^input_clip_\d+$/i.test(this.inputs[index].name)) {
                        this.removeInput(index);
                    }
                }
            } else {
                for (const model of modelInputs(this)) {
                    const index = Number(model.name.match(/\d+$/)[0]);
                    if (!this.inputs.some((input) => input.name === clipInputName(index))) {
                        this.addInput(clipInputName(index), "CLIP");
                    }
                }
            }
            ensureTrailingInputs(this);
            reorderInputs(this);
            updateIndividualClipToggle(this);
            updateSelection(this);
        };

        const originalAfterConfigured = nodeType.prototype.onAfterGraphConfigured;
        nodeType.prototype.onAfterGraphConfigured = function () {
            originalAfterConfigured?.apply(this, arguments);
            ensureTrailingInputs(this);
            updateIndividualClipToggle(this);
            updateSelection(this);
        };
    },
});
