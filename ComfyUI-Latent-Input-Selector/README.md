# ComfyUI Latent Input Selector

Select one of several `LATENT` inputs from a single dropdown. The node starts
with one input and grows automatically when a new latent input is connected.
Use **Add latent input** when you need another empty socket. Unused trailing
inputs are removed automatically.

This plugin is standalone and does not depend on the Diffusion Model Input
Selector.

## Installation

Copy this `ComfyUI-Latent-Input-Selector` folder into
`ComfyUI/custom_nodes/`, then restart ComfyUI. Search for **Latent Input
Selector** in the node menu.

See [RELEASE](https://github.com/Trilzauce/ComfyUI-Model-And-Latent-Selectors/releases)
for the `v1.0.0` release details.

## Usage

1. Add the **Latent Input Selector** node to a workflow.
2. Connect `Empty Latent Image` nodes or subgraph latent outputs to its
   `input_latent_N` inputs.
3. Choose the source node from the `selection` dropdown.
4. Select an added input in `remove_input` and click **Remove latent input** to
   disconnect and remove it. The first input cannot be removed.

The output is named `latent_output` and contains the complete latent object
from the selected source, including its shape and batch metadata.

## Examples

### Using Subgraph Outputs

Connect multiple subgraph outputs to the selector. Each connected output is
available in the dropdown by its configured label.

<img width="1818" height="789" alt="Latent subgraph outputs" src="https://github.com/user-attachments/assets/bd282a56-855f-4db1-8015-f3f0d6904481" />

### Configuring a Subgraph

Inside the subgraph, expose each latent image as a labeled output. Those labels
are shown by the selector in the main workflow.

<img width="823" height="1133" alt="Configured latent subgraph" src="https://github.com/user-attachments/assets/9409ab58-9a92-4f8d-a954-5c5a530c581d" />

### Using Direct Latent Connections

The selector can also accept `Empty Latent Image` nodes directly, without a
subgraph. The node title is used as the dropdown label.

<img width="1586" height="1005" alt="Direct latent connections" src="https://github.com/user-attachments/assets/b8caaca2-3520-4ade-bab6-82b174039716" />
