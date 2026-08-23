import { app } from "../../scripts/app.js";

const NODE_NAME = "LatentImageInputSwitch";

function latentInputs(node) {
    return node.inputs.filter((input) => /^input_latent_\d+$/i.test(input.name));
}

function inputName(index) {
    return `input_latent_${index}`;
}

function inputIndex(name) {
    return Number(name.match(/^input_latent_(\d+)$/i)[1]);
}

function sourceLabel(node, input) {
    if (!input.link) {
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
    node.setDirtyCanvas(true, true);
}

function ensureTrailingInput(node) {
    const inputs = latentInputs(node);
    if (inputs.length === 0) {
        node.addInput(inputName(1), "LATENT");
        return;
    }

    let highestIndex = Math.max(...inputs.map((input) => inputIndex(input.name)));
    while (/^input_latent_\d+$/i.test(node.inputs.at(-1)?.name) && node.inputs.at(-1).link === null) {
        const trailing = node.inputs.at(-1);
        if (latentInputs(node).length <= 1) {
            break;
        }
        node.removeInput(node.inputs.indexOf(trailing));
    }

    highestIndex = Math.max(...latentInputs(node).map((input) => inputIndex(input.name)), 0);
    if (node.inputs.at(-1)?.link !== null) {
        highestIndex += 1;
        node.addInput(inputName(highestIndex), "LATENT");
    }
}

app.registerExtension({
    name: "Comfy.LatentImageInputSwitch",

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData.name !== NODE_NAME) {
            return;
        }

        const originalCreated = nodeType.prototype.onNodeCreated;
        nodeType.prototype.onNodeCreated = function () {
            originalCreated?.apply(this, arguments);
            this.addWidget("button", "Add latent input", null, () => {
                const inputs = latentInputs(this);
                const nextIndex = Math.max(...inputs.map((input) => inputIndex(input.name)), 0) + 1;
                this.addInput(inputName(nextIndex), "LATENT");
                updateSelection(this);
                this.setDirtyCanvas(true, true);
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