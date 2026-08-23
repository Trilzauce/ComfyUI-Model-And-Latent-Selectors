import { app } from "../../scripts/app.js";

const NODE_NAMES = new Set(["LatentInputSelector", "LatentImageInputSwitch"]);

function latentInputs(node) {
    return node.inputs.filter((input) => /^input_latent_\d+$/i.test(input.name));
}

function inputName(index) {
    return `input_latent_${index}`;
}

function compactInputs(node) {
    const inputs = latentInputs(node);
    const renamed = new Map();

    inputs.forEach((input, index) => {
        const oldName = input.name.toLowerCase();
        const newName = inputName(index + 1);
        renamed.set(oldName, newName);
        input.name = newName;
    });

    for (const widgetName of ["selection", "remove_input"]) {
        const widget = node.widgets?.find((item) => item.name === widgetName);
        const oldValue = widget?.value?.toLowerCase?.();
        if (widget && oldValue && renamed.has(oldValue)) {
            widget.value = renamed.get(oldValue);
        }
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
    return output?.label || output?.localized_name || source.title || source.comfyClass || source.type;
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
        savedValue ?? inputName(1),
        null,
        { values: [inputName(1)] },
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

    const removable = latentInputs(node).filter(
        (input) => input.name.toLowerCase() !== inputName(1) && input.link != null,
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

    const connected = latentInputs(node)
        .map((input) => ({ value: input.name.toLowerCase(), label: sourceLabel(node, input) }))
        .filter((item) => item.label);
    const values = connected.map((item) => item.value);
    const labels = Object.fromEntries(connected.map((item) => [item.value, item.label]));
    const previous = widget.value;

    widget.options.values = values;
    widget.options.getOptionLabel = (value) => labels[value] || String(value);
    const legacyMatch = typeof previous === "string" ? previous.match(/\((?:input_)?latent_(\d+)\)$/i) : null;
    const legacyValue = legacyMatch ? inputName(Number(legacyMatch[1])) : previous;
    const indexedValue = typeof legacyValue === "number" ? values[legacyValue] : legacyValue;
    widget.value = values.includes(indexedValue) ? indexedValue : values[0] || inputName(1);
    updateRemoval(node);
    node.setDirtyCanvas(true, true);
}

function ensureTrailingInput(node) {
    compactInputs(node);
    const inputs = latentInputs(node);
    if (inputs.length === 0) {
        node.addInput(inputName(1), "LATENT");
        return;
    }

    while (/^input_latent_\d+$/i.test(node.inputs.at(-1)?.name) && node.inputs.at(-1).link === null) {
        const trailing = node.inputs.at(-1);
        if (latentInputs(node).length <= 1) {
            break;
        }
        node.removeInput(node.inputs.indexOf(trailing));
    }

    if (node.inputs.at(-1)?.link !== null) {
        node.addInput(inputName(latentInputs(node).length + 1), "LATENT");
    }
}

app.registerExtension({
    name: "Comfy.LatentInputSelector",

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (!NODE_NAMES.has(nodeData.name)) {
            return;
        }

        const originalCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            originalCreated?.apply(this, arguments);
            this.addWidget("button", "Add latent input", null, () => {
                compactInputs(this);
                const inputs = latentInputs(this);
                this.addInput(inputName(inputs.length + 1), "LATENT");
                updateSelection(this);
                this.setDirtyCanvas(true, true);
            });
            this.addWidget("combo", "remove_input", "", null, { values: [] });
            this.addWidget("button", "Remove latent input", null, () => {
                const removeWidget = this.widgets.find((item) => item.name === "remove_input");
                const inputNameToRemove = removeWidget?.value;
                if (!inputNameToRemove || inputNameToRemove === inputName(1)) {
                    return;
                }

                const inputIndexToRemove = this.findInputSlot(inputNameToRemove);
                if (inputIndexToRemove > 0) {
                    if (this.inputs[inputIndexToRemove].link !== null) {
                        this.disconnectInput(inputIndexToRemove, true);
                    }
                    this.removeInput(inputIndexToRemove);
                    ensureTrailingInput(this);
                    updateSelection(this);
                    this.setDirtyCanvas(true, true);
                }
            });
            ensureTrailingInput(this);
            updateSelection(this);
        };

        const originalConnectionChange = nodeType.prototype.onConnectionsChange;
        nodeType.prototype.onConnectionsChange = function () {
            originalConnectionChange?.apply(this, arguments);
            ensureTrailingInput(this);
            updateSelection(this);
        };

        const originalConfigure = nodeType.prototype.onConfigure;
        nodeType.prototype.onConfigure = function () {
            originalConfigure?.apply(this, arguments);
            let latentIndex = 0;
            for (const input of this.inputs) {
                if (/^(?:input_)?latent_/i.test(input.name) || input.type === "LATENT") {
                    input.name = inputName(++latentIndex);
                }
            }
            ensureTrailingInput(this);
            updateSelection(this);
        };

        const originalAfterConfigured = nodeType.prototype.onAfterGraphConfigured;
        nodeType.prototype.onAfterGraphConfigured = function () {
            originalAfterConfigured?.apply(this, arguments);
            ensureTrailingInput(this);
            updateSelection(this);
        };
    },
});