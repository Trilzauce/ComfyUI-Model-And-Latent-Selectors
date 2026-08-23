# ComfyUI Latent Input Selector

Select one of several `LATENT` inputs from a single dropdown. The node starts
with one input and grows automatically when a new latent input is connected.
Use **Add latent input** when you need another empty socket. Unused trailing
inputs are removed automatically.

## Installation

Clone or copy this repository into `ComfyUI/custom_nodes/`, then restart
ComfyUI. Search for **Latent Input Selector** in the node menu.

## Usage

1. Add the **Latent Input Selector** node to a workflow.
2. Connect `Empty Latent Image` nodes to its `input_latent_N` inputs.
3. Choose the source node from the `selection` dropdown.
4. Select an added input in `remove_input` and click **Remove latent input** to
	disconnect and remove it. The first input cannot be removed.

The output is named `latent_output` and contains the complete latent object from the selected source, including
its shape and batch metadata.

## Examples

Example of using subgraphs as input]
![Example of using subgraphs as input](/README-images/example_use_of_subgraph.png)
Example of how the inside of a subgraph can be set up
![Example of how the inside of a subgraph can be set up](/README-images/example_inside_of_subgraph.png)

Example use of only empty latent image
![Example use of only empty latent image](/README-images/example_use_of_only_empty_latent_image.png)