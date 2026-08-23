# ComfyUI Latent Image Input Switch

Select one of several `LATENT` inputs from a single dropdown. The node starts
with one input and grows automatically when a new latent input is connected.
Use **Add latent input** when you need another empty socket. Unused trailing
inputs are removed automatically.

## Installation

Clone or copy this repository into `ComfyUI/custom_nodes/`, then restart
ComfyUI. Search for **Latent Image Input Switch** in the node menu.

## Usage

1. Add the node to a workflow.
2. Connect `Empty Latent Image` nodes to its `input_latent_N` inputs.
3. Choose the source node from the `selection` dropdown.

The output is named `latent_output` and contains the complete latent object from the selected source, including
its shape and batch metadata.