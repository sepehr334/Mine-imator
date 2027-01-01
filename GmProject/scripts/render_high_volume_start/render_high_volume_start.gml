/// @desc Checks whether light is visible in the air and clears the light beams.

function render_high_volume_start()
{
	render_volume_enabled = (env_volume && env_volume_density > 0)

	if (!render_volume_enabled)
		return 0

	render_surface_volume_light = surface_require(render_surface_volume_light, render_width, render_height, false, surface_rgba16float)
	surface_set_target(render_surface_volume_light)
	{
		draw_clear_alpha(c_black, 0)
	}
	surface_reset_target()
}
