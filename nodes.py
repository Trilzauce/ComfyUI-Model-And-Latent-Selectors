import re


class LatentInputSelector:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "selection": ("STRING", {"default": "input_latent_1"}),
            },
            "optional": {
                "input_latent_1": ("LATENT",),
            },
        }

    RETURN_TYPES = ("LATENT",)
    RETURN_NAMES = ("latent_output",)
    FUNCTION = "select_latent"
    CATEGORY = "latent"

    def select_latent(self, selection, **kwargs):
        selection = str(selection)
        input_match = re.search(r"\((?:input_)?latent_(\d+)\)$", selection, re.IGNORECASE)
        input_name = (
            f"input_latent_{input_match.group(1)}"
            if input_match
            else selection
            if re.fullmatch(r"input_latent_\d+", selection, re.IGNORECASE)
            else re.sub(r"^latent_", "input_latent_", selection, count=1, flags=re.IGNORECASE)
        )
        selected_latent = kwargs.get(input_name)
        if selected_latent is None and input_match:
            selected_latent = kwargs.get(f"latent_{input_match.group(1)}")
        if selected_latent is None:
            raise ValueError("The selected latent input is not connected")
        return (selected_latent,)


NODE_CLASS_MAPPINGS = {
    "LatentInputSelector": LatentInputSelector,
    "LatentImageInputSwitch": LatentInputSelector,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "LatentInputSelector": "Latent Input Selector",
    "LatentImageInputSwitch": "Latent Input Selector",
}