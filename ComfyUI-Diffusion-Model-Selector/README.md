# ComfyUI Diffusion Model Input Selector

Select one of several `MODEL` inputs from a dropdown. The node outputs the
selected diffusion model and its corresponding `CLIP`. Each model input has an
optional paired CLIP input; connect a shared CLIP instead to use the same CLIP
for every model that does not have a paired CLIP.

The node starts with one model input and adds another when the last model input
is connected. Use **Add model input** to add an empty model/CLIP pair. Unused
trailing pairs are removed automatically. Model inputs are listed first,
followed by their individual CLIP inputs and the shared CLIP input.

Use **Remove individual CLIPs** to remove all per-model CLIP inputs and keep
only the shared CLIP input. The node asks for confirmation because connected
individual CLIP inputs will be disconnected. Use **Re-add optional individual
CLIP** to restore the per-model CLIP inputs.

## Installation

Copy this `ComfyUI-Diffusion-Model-Selector` folder into
`ComfyUI/custom_nodes/`, then restart ComfyUI. This plugin is standalone and
does not depend on the Latent Input Selector.

## Usage

1. Add **Diffusion Model Input Selector** to a workflow.
2. Connect diffusion model outputs to its `input_model_N` inputs.
3. Optionally connect a per-model CLIP to the matching `input_clip_N`.
4. Alternatively, connect one shared CLIP to `shared_clip`. A paired CLIP
   takes precedence over the shared CLIP for that model.
5. Choose a model from the `selection` dropdown.

The node returns the selected model as `model_output` and its CLIP as
`clip_output`. The selected model must have either a paired CLIP or a shared
CLIP connected.

## Examples

### Selecting a Diffusion Model

Connect multiple model-loader nodes to the selector. Each model input appears
in the `selection` dropdown, labeled by the title of the connected node.

<img width="900" alt="Multiple diffusion model inputs" src="./assets/diffusion-model-selection.svg" />

### Using Paired CLIP Inputs

Connect one CLIP loader to the matching `input_clip_N` socket for each model.
The paired CLIP is always used for that model, even when a shared CLIP is also
connected.

<img width="900" alt="Paired model and CLIP inputs" src="./assets/paired-model-clip.svg" />

### Using a Shared CLIP

If several models use the same CLIP, connect one CLIP loader to `shared_clip`.
The shared CLIP is returned for every selected model that does not have its own
paired CLIP.

<img width="900" alt="Shared CLIP input" src="./assets/shared-clip.svg" />
