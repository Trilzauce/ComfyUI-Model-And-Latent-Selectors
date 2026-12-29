# ComfyUI Model and Latent Selectors

This repository contains two independent ComfyUI plugins. Install only the
plugin you need; neither plugin depends on the other.

| Plugin | Purpose | README |
| --- | --- | --- |
| Latent Input Selector | Choose from one of several `LATENT` inputs | [ComfyUI-Latent-Input-Selector](./ComfyUI-Latent-Input-Selector/) |
| Diffusion Model Input Selector | Choose a diffusion `MODEL` and its matching `CLIP` | [ComfyUI-Diffusion-Model-Selector](./ComfyUI-Diffusion-Model-Selector/) |

## Plugins

### Latent Input Selector

The Latent Input Selector provides a dynamic node that exposes several latent
sockets and sends the selected latent to a single output. It starts with one
input and adds another socket as connections grow. The node's dropdown uses
labels from subgraph outputs or the titles of directly connected latent nodes.

Unused trailing inputs are removed automatically. You can add an empty socket
with **Add latent input**, or select a connected input and use **Remove latent
input** to disconnect and remove it. The first input cannot be removed.

See the [plugin README](./ComfyUI-Latent-Input-Selector/README.md) for usage
and examples.

### Diffusion Model Input Selector

The Diffusion Model Input Selector provides a dynamic node for selecting among
multiple diffusion models. Each model may have an optional, matching CLIP input.
A shared CLIP can instead supply the CLIP for models that do not have an
individual CLIP; an individual CLIP takes precedence when both are present.

The node grows as model connections are added, removes unused trailing inputs,
and supports clearing or restoring all optional individual CLIP sockets.

See the [plugin README](./ComfyUI-Diffusion-Model-Selector/README.md) for usage
and configuration details.

## Installation

Clone or download this repository, then copy one or both plugin folders into
`ComfyUI/custom_nodes/`:

```text
ComfyUI/custom_nodes/
├── ComfyUI-Latent-Input-Selector/
└── ComfyUI-Diffusion-Model-Selector/
```

For example, copy only `ComfyUI-Latent-Input-Selector/` if you only want latent
selection. Copy only `ComfyUI-Diffusion-Model-Selector/` if you only want model
and CLIP selection. Restart ComfyUI after installing or removing a plugin.

Do not copy the repository root itself as a ComfyUI custom node; the plugin
folders are the independently loadable packages.
