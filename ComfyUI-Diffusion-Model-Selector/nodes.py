import re


class DiffusionModelInputSelector:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "selection": ("STRING", {"default": "input_model_1"}),
            },
            "optional": {
                "input_model_1": ("MODEL",),
                "input_clip_1": ("CLIP",),
                "shared_clip": ("CLIP",),
            },
        }

    RETURN_TYPES = ("MODEL", "CLIP")
    RETURN_NAMES = ("model_output", "clip_output")
    FUNCTION = "select_model"
    CATEGORY = "model"

    def select_model(self, selection, **kwargs):
        selection = str(selection)
        input_match = re.search(r"\((?:input_)?model_(\d+)\)$", selection, re.IGNORECASE)
        input_name = (
            f"input_model_{input_match.group(1)}"
            if input_match
            else selection
            if re.fullmatch(r"input_model_\d+", selection, re.IGNORECASE)
            else re.sub(r"^model_", "input_model_", selection, count=1, flags=re.IGNORECASE)
        )
        selected_model = kwargs.get(input_name)
        if selected_model is None and input_match:
            selected_model = kwargs.get(f"model_{input_match.group(1)}")
        if selected_model is None:
            raise ValueError("The selected model input is not connected")

        model_match = re.fullmatch(r"input_model_(\d+)", input_name, re.IGNORECASE)
        if model_match is None:
            raise ValueError("The selected model input is invalid")

        selected_clip = kwargs.get(f"input_clip_{model_match.group(1)}")
        if selected_clip is None:
            selected_clip = kwargs.get("shared_clip")
        if selected_clip is None:
            raise ValueError("Connect a CLIP to the selected model or to the shared CLIP input")

        return (selected_model, selected_clip)


NODE_CLASS_MAPPINGS = {
    "DiffusionModelInputSelector": DiffusionModelInputSelector,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "DiffusionModelInputSelector": "Diffusion Model Input Selector",
}
