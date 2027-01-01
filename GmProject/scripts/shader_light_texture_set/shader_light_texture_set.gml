/// @desc Binds the picture projected by the current spot light.

function shader_light_texture_set()
{
	render_set_uniform_int(e_uniform.LIGHT_TEXTURE_ENABLED, render_light_tex != null)

	if (render_light_tex = null)
		return 0

	var stage = sampler_handle[e_sampler.LIGHT_TEXTURE];
	texture_set_stage(stage, sprite_get_texture(render_light_tex, 0))
	gpu_set_texrepeat_ext(stage, true)
	gpu_set_texfilter_ext(stage, true)
	render_set_uniform(e_uniform.LIGHT_TEXTURE_TRANSFORM, [ cos(render_light_tex_angle), sin(render_light_tex_angle), render_light_tex_scale, 0 ])
}
