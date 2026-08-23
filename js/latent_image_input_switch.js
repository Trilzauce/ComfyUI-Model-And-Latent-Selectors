import { app } from "../../scripts/app.js";

const NODE_NAME = "LatentImageInputSwitch";

function latentInputs(node) {
    return node.inputs.filter((input) => /^latent_\d+$/i.test(input.name));
}

function inputName(index) {
    return `latent_${index}`;
}

function sourceLabel(node, input) {
    if (!input.link) {
        return null;
    }

    const links = node.graph?.links;
    const link = links?.get ? links.get(input.link) : links?.[input.link];
    const sourceId = link?.origin_id ?? link?.originId;
    const source = sourceId === undefined ? null : node.graph.getNodeById(sourceId);
    if (!source) {
        return null;
    }

    return `${source.title || source.comfyClass || source.type} (${input.name})`;
}

function updateSelection(node) {
    const widget = node.widgets?.find((item) => item.name === "selection");
    if (!widget) {
        return;
    }

    const connected = latentInputs(node)
        .map((input) => ({ value: input.name, label: sourceLabel(node, input) }))
        .filter((item) => item.label);
    const labels = connected.map((item) => item.label);
    const previous = widget.value;

    widget.options.values = labels;
    widget.value = labels.includes(previous) ? previous : labels[0] || inputName(1);
    node.setDirtyCanvas(true, true);
}

function ensureTrailingInput(node) {
    const inputs = latentInputs(node);
    if (inputs.length === 0) {
        node.addInput(inputName(1), "LATENT");
        return;
    }

    let highestIndex = Math.max(...inputs.map((input) => Number(input.name.slice(7))));
    while (/^latent_\d+$/i.test(node.inputs.at(-1)?.name) && node.inputs.at(-1).link === null) {
        const trailing = node.inputs.at(-1);
        if (latentInputs(node).length <= 1) {
            break;
        }
        node.removeInput(node.inputs.indexOf(trailing));
    }

    if (node.inputs.at(-1)?.name.toLowerCase() !== inputName(highestIndex)) {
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
                const nextIndex = Math.max(...inputs.map((input) => Number(input.name.slice(7))), 0) + 1;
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
            const savedInputs = arguments[0]?.inputs || [];
            for (const savedInput of savedInputs) {
                if (/^latent_\d+$/i.test(savedInput.name) && !this.inputs.some((input) => input.name === savedInput.name)) {
                    this.addInput(savedInput.name, "LATENT");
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