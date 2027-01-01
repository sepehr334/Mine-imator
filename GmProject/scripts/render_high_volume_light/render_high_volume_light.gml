/// @desc Adds the visible beam of a light, after its shadow map has been rendered.
/// @arg timeline
/// @arg shadows

function render_high_volume_light(tl, usebuffer)
{
	var strength, dir;
	strength = render_light_strength * app.env_volume_lights * tl.value[e_value.LIGHT_VOLUME_STRENGTH]
	dir = vec3_normalize(point3D_sub(render_light_to, render_light_from))

	if (strength <= 0 || render_light_far <= 0)
		return 0

	surface_set_target(render_surface_volume_light)
	{
		gpu_set_blendmode_ext(bm_one, bm_one)

		render_shader_obj = shader_map[?shader_high_volume_light]
		with (render_shader_obj)
		{
			shader_set(shader)
			shader_high_volume_common_set()

			render_set_uniform_int(e_uniform.LIGHT_SPOT, tl.type = e_tl_type.SPOT_LIGHT)
			render_set_uniform_int(e_uniform.SHADOWS_ENABLED, usebuffer)
			render_set_uniform_vec3(e_uniform.LIGHT_POSITION, render_light_from[X], render_light_from[Y], render_light_from[Z])
			render_set_uniform_vec3(e_uniform.LIGHT_DIRECTION, dir[X], dir[Y], dir[Z])
			render_set_uniform(e_uniform.LIGHT_ANGLE, degtorad(min(render_light_fov, 178) * 0.5))
			render_set_uniform_color(e_uniform.LIGHT_COLOR, render_light_color, 1)
			render_set_uniform(e_uniform.LIGHT_STRENGTH, strength)
			render_set_uniform(e_uniform.LIGHT_NEAR, render_light_near)
			render_set_uniform(e_uniform.LIGHT_FAR, render_light_far)
			render_set_uniform(e_uniform.LIGHT_FADE_SIZE, render_light_fade_size)
			render_set_uniform_int(e_uniform.LIGHT_REALISTIC_FALLOFF, render_light_realistic_falloff)

			if (tl.type = e_tl_type.SPOT_LIGHT)
			{
				render_set_uniform(e_uniform.LIGHT_SPOT_SHARPNESS, render_light_spot_sharpness)
				render_set_uniform(e_uniform.LIGHT_MATRIX, render_spot_matrix)
				render_set_uniform(e_uniform.SHADOW_MATRIX, render_shadow_matrix)
				render_set_uniform_int(e_uniform.GOBO_ENABLED, render_light_gobo_enabled)
				render_set_uniform_vec2(e_uniform.GOBO_OFFSET, render_light_gobo_offset_x, render_light_gobo_offset_y)
				render_set_uniform_vec2(e_uniform.GOBO_REPEAT, render_light_gobo_repeat_x, render_light_gobo_repeat_y)

				var gobosampler = sampler_handle[e_sampler.LIGHT_GOBO];
				texture_set_stage(gobosampler, sprite_get_texture(render_light_gobo_texture, 0))
				gpu_set_texfilter_ext(gobosampler, true)
				gpu_set_texrepeat_ext(gobosampler, true)
			}

			if (usebuffer)
			{
				var stage = sampler_handle[e_sampler.SHADOW_BUFFER];
				texture_set_stage(stage, surface_get_texture(tl.type = e_tl_type.SPOT_LIGHT ? render_surface_spot_buffer : render_surface_point_atlas_buffer))
				gpu_set_texfilter_ext(stage, false)
				gpu_set_texrepeat_ext(stage, false)
				render_set_uniform_vec3(e_uniform.SHADOW_POSITION, render_shadow_from[X], render_shadow_from[Y], render_shadow_from[Z])
			}
		}

		draw_blank(0, 0, render_width, render_height)

		with (render_shader_obj)
			shader_clear()

		gpu_set_blendmode(bm_normal)
	}
	surface_reset_target()
}
