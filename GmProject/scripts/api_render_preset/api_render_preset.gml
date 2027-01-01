/// @desc Chooses one of the quality presets of a renderer.
/// @arg map

function api_render_preset(map)
{
	var preset, renderer;
	preset = value_get_string(map[?"preset"])
	renderer = e_renderer.STANDARD

	if (value_get_string(map[?"renderer"], "standard") = "realistic")
	{
		if (trial_version)
			return api_error("The realistic renderer is not available in the trial version")

		renderer = e_renderer.REALISTIC
	}

	if (is_undefined(render_preset_map[?preset]))
		preset += ".mirender"
	
	if (is_undefined(render_preset_map[?preset]))
		return api_error("Unknown render preset \"" + preset + "\"")

	renderer_edit = renderer
	render_preset_edit = render_preset_map[?project_render_preset[renderer]]
	action_project_render_preset(preset)
	render_preset_edit = render_preset_map[?preset]
}
