function shader_high_volume_set()
{
	shader_high_volume_common_set()

	var sunlight, shadows, ambient;
	sunlight = (app.env_sunlight_color_final != c_black)
	shadows = (sunlight && render_shadows && render_cascades_count > 0 && surface_exists(render_surface_sun_buffer[0]))
	ambient = (render_shadows ? app.env_ambient_color_final : c_white)

	render_set_uniform(e_uniform.AMBIENT_COLOR, [ color_get_red(ambient) / 255 * app.env_volume_ambient, color_get_green(ambient) / 255 * app.env_volume_ambient, color_get_blue(ambient) / 255 * app.env_volume_ambient, 1 ])
	render_set_uniform_vec3(e_uniform.LIGHT_DIRECTION, app.env_sun_direction[X], app.env_sun_direction[Y], app.env_sun_direction[Z])
	render_set_uniform_color(e_uniform.LIGHT_COLOR, app.env_sunlight_color_final, 1)
	render_set_uniform(e_uniform.LIGHT_STRENGTH, sunlight ? app.env_sunlight_strength * app.env_sunlight_volume_strength * app.env_volume_sun : 0)
	render_set_uniform_int(e_uniform.SHADOWS_ENABLED, shadows)
	render_set_uniform_int(e_uniform.CASCADE_COUNT, shadows ? render_cascades_count : 0)

	if (!shadows)
		return 0

	var cascade1, cascade2, samplers;
	cascade1 = render_cascades[render_cascades_count > 1 ? 1 : 0]
	cascade2 = render_cascades[render_cascades_count > 2 ? 2 : render_cascades_count - 1]
	render_set_uniform_mat4_array(e_uniform.LIGHT_MAT_BIAS_MVP, [ render_cascades[0].matBias, cascade1.matBias, cascade2.matBias ])
	render_set_uniform(e_uniform.SUN_NEAR, [ render_cascades[0].near, cascade1.near, cascade2.near ])
	render_set_uniform(e_uniform.SUN_FAR, [ render_cascades[0].far, cascade1.far, cascade2.far ])

	samplers = [ e_sampler.DEPTH_BUFFER0, e_sampler.DEPTH_BUFFER1, e_sampler.DEPTH_BUFFER2 ]
	for (var i = 0; i < 3; i++)
	{
		texture_set_stage(sampler_handle[samplers[i]], surface_get_texture(render_surface_sun_buffer[min(i, render_cascades_count - 1)]))
		gpu_set_texfilter_ext(sampler_handle[samplers[i]], false)
		gpu_set_texrepeat_ext(sampler_handle[samplers[i]], false)
	}
}
