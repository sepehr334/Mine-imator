/// @desc Sets the uniforms shared by the volumetric shaders.

function shader_high_volume_common_set()
{
	var steps, time, move;
	steps = app.env_volume_quality
	if (renderer_current = e_renderer.REALISTIC)
		steps = max(8, ceil(steps / 2)) // The noise is averaged between samples

	time = app.env_time / 60
	move = app.env_volume_speed * time

	texture_set_stage(sampler_handle[e_sampler.DEPTH_BUFFER], surface_get_texture(render_surface_depth))
	gpu_set_texrepeat_ext(sampler_handle[e_sampler.DEPTH_BUFFER], false)
	gpu_set_texfilter_ext(sampler_handle[e_sampler.DEPTH_BUFFER], false)
	shader_bind_sample_noise()

	render_set_uniform(e_uniform.NEAR, depth_near)
	render_set_uniform(e_uniform.FAR, depth_far)
	render_set_uniform(e_uniform.PROJ_MATRIX_INV, matrix_inverse_ext(proj_matrix))
	render_set_uniform(e_uniform.VIEW_MATRIX_INV, matrix_inverse_ext(view_matrix))
	render_set_uniform_vec2(e_uniform.SCREEN_SIZE, render_width, render_height)
	render_set_uniform_vec3(e_uniform.CAMERA_POSITION, cam_from[X], cam_from[Y], cam_from[Z])
	render_set_uniform(e_uniform.GAMMA, render_gamma)

	render_set_uniform(e_uniform.VOLUME_DENSITY, app.env_volume ? app.env_volume_density * 0.004 : 0)
	render_set_uniform_color(e_uniform.VOLUME_COLOR, app.env_volume_color, 1)
	render_set_uniform_vec2(e_uniform.VOLUME_HEIGHT, app.env_volume_height, app.env_volume_falloff)
	render_set_uniform_vec2(e_uniform.VOLUME_NOISE, app.env_volume_noise, max(1, app.env_volume_noise_size))
	render_set_uniform_vec3(e_uniform.VOLUME_OFFSET, sin(degtorad(app.env_wind_direction)) * move, cos(degtorad(app.env_wind_direction)) * move, 0)
	render_set_uniform(e_uniform.VOLUME_TIME, time)
	render_set_uniform(e_uniform.VOLUME_SCATTERING, clamp(app.env_volume_scattering, 0, 0.95))
	render_set_uniform(e_uniform.VOLUME_DISTANCE, app.env_volume_distance)
	render_set_uniform_int(e_uniform.VOLUME_STEPS, steps)

	render_set_uniform_int(e_uniform.VOLUME_ZONES, render_volume_zones)
	render_set_uniform_mat4_array(e_uniform.VOLUME_ZONE_MATRIX, render_volume_zone_matrix)
	render_set_uniform(e_uniform.VOLUME_ZONE_SHAPE, render_volume_zone_shape)
	render_set_uniform(e_uniform.VOLUME_ZONE_NOISE, render_volume_zone_noise)
	render_set_uniform(e_uniform.VOLUME_ZONE_POSITION, render_volume_zone_position)
	render_set_uniform(e_uniform.VOLUME_ZONE_COLOR, render_volume_zone_color)
}
