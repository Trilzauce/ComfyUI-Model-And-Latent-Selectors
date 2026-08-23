import { app } from "../../scripts/app.js";

const NODE_NAME = "LatentImageInputSwitch";

function latentInputs(node) {
    return node.inputs.filter((input) => input.name.startsWith("latent_"));
}

function inputName(index) {
    return `latent_${index}`;
}

function sourceLabel(node, input) {
    if (!input.link) {
        return null;
    }

    const link = node.graph?.links?.[input.link];
    const source = link ? node.graph.getNodeById(link.origin_id) : null;
    if (!source) {
        return null;
    }

    return `${source.title || source.type} (${input.name})`;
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

    let highestIndex = Math.max(...inputs.map((input) => Number(input.name.slice(6))));
    while (node.inputs.at(-1)?.name.startsWith("latent_") && node.inputs.at(-1).link === null) {
        const trailing = node.inputs.at(-1);
        if (latentInputs(node).length <= 1) {
            break;
        }
        node.removeInput(node.inputs.indexOf(trailing));
    }

    if (node.inputs.at(-1)?.name !== inputName(highestIndex)) {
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
                const nextIndex = Math.max(...inputs.map((input) => Number(input.name.slice(6))), 0) + 1;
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
            ensureTrailingInput(this);
            updateSelection(this);
        };
    },
});