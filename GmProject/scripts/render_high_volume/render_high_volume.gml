/// @desc Adds fog, smoke and light beams to the lit scene.
/// @arg basesurface

function render_high_volume(basesurf)
{
	var prevsurf;

	// Light caught by the scene and the shapes, with the remaining visibility in alpha
	render_surface_volume = surface_require(render_surface_volume, render_width, render_height, false, surface_rgba16float)
	surface_set_target(render_surface_volume)
	{
		draw_clear_alpha(c_black, 1)

		render_shader_obj = shader_map[?shader_high_volume]
		with (render_shader_obj)
		{
			shader_set(shader)
			shader_high_volume_set()
		}

		for (var i = -1; i < render_volume_zones; i++)
		{
			if (i < 0 && !env_volume)
				continue

			with (render_shader_obj)
				render_set_uniform_int(e_uniform.VOLUME_ZONE, i)

			// Shapes cover everything behind them
			if (i < 0)
				gpu_set_blendmode_ext(bm_one, bm_zero)
			else
				gpu_set_blendmode_ext_sepalpha(bm_one, bm_src_alpha, bm_zero, bm_src_alpha)

			draw_blank(0, 0, render_width, render_height)
		}

		gpu_set_blendmode(bm_normal)
		with (render_shader_obj)
			shader_clear()
	}
	surface_reset_target()

	render_surface_hdr[0] = surface_require(render_surface_hdr[0], render_width, render_height, true, surface_rgba16float)
	prevsurf = render_surface_hdr[0]

	surface_set_target(prevsurf)
	{
		draw_clear_alpha(c_black, 0)
		gpu_set_blendmode_ext(bm_one, bm_zero)
		draw_surface_exists(basesurf, 0, 0)
		gpu_set_blendmode(bm_normal)
	}
	surface_reset_target()

	surface_set_target(basesurf)
	{
		draw_clear_alpha(c_black, 0)

		render_shader_obj = shader_map[?shader_high_volume_apply]
		with (render_shader_obj)
		{
			shader_set(shader)
			texture_set_stage(sampler_handle[e_sampler.VOLUME_BUFFER], surface_get_texture(render_surface_volume))
			texture_set_stage(sampler_handle[e_sampler.VOLUME_LIGHT_BUFFER], surface_get_texture(render_surface_volume_light))
			texture_set_stage(sampler_handle[e_sampler.DEPTH_BUFFER], surface_get_texture(render_surface_depth))
			gpu_set_texrepeat_ext(sampler_handle[e_sampler.VOLUME_BUFFER], false)
			gpu_set_texrepeat_ext(sampler_handle[e_sampler.VOLUME_LIGHT_BUFFER], false)
			gpu_set_texrepeat_ext(sampler_handle[e_sampler.DEPTH_BUFFER], false)
			render_set_uniform_vec2(e_uniform.SCREEN_SIZE, render_width, render_height)
			render_set_uniform(e_uniform.FAR, depth_far)
			render_set_uniform_int(e_uniform.VOLUME_BLUR, renderer_current = e_renderer.STANDARD)
		}

		gpu_set_blendmode_ext(bm_one, bm_zero)
		draw_surface_exists(prevsurf, 0, 0)
		gpu_set_blendmode(bm_normal)

		with (render_shader_obj)
			shader_clear()
	}
	surface_reset_target()
}
