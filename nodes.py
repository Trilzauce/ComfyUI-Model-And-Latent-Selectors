import re


class LatentImageInputSwitch:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "selection": ("STRING", {"default": "latent_1"}),
            },
            "optional": {
                "latent_1": ("LATENT",),
            },
        }

    RETURN_TYPES = ("LATENT",)
    RETURN_NAMES = ("latent",)
    FUNCTION = "select_latent"
    CATEGORY = "latent"

    def select_latent(self, selection, **kwargs):
        selection = str(selection)
        input_match = re.search(r"\(latent_(\d+)\)$", selection)
        input_name = input_match.group(0)[1:-1] if input_match else selection
        selected_latent = kwargs.get(input_name)
        if selected_latent is None:
            raise ValueError("The selected latent input is not connected")
        return (selected_latent,)


NODE_CLASS_MAPPINGS = {
    "LatentImageInputSwitch": LatentImageInputSwitch,
}

NODE_DISPLAY_NAME_MAPPINGS = {
    "LatentImageInputSwitch": "Latent Image Input Switch",
}