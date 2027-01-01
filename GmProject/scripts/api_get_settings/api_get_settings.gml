/// @desc Writes the current environment and render settings.

/// @arg map

function api_get_settings(map)
{
	api_reply_start()

	// Everything that is saved in the project file
	if (value_get_real(map[?"details"], false))
	{
		json_save_object_start("details")
		project_save_render()
		project_save_environment()
		json_save_object_done()
	}

	json_save_object_start("environment")
		json_save_var("dimension", env_dimension)
		json_save_var("biome", env_biome)
		json_save_var("sky_time", env_sky_time)
		json_save_var("sky_rotation", env_sky_rotation)
		json_save_var_color("sky_color", env_sky_color)
		json_save_var("sunlight_strength", env_sunlight_strength)
		json_save_var_color("sunlight_color", env_sunlight_color)
		json_save_var_color("ambient_color", env_ambient_color)
		json_save_var_color("night_color", env_night_color)
		json_save_var("brightness", env_brightness)
		json_save_var_bool("clouds_show", env_sky_clouds_show)
		json_save_var("clouds_mode", env_sky_clouds_mode)
		json_save_var_bool("fog_show", env_fog_show)
		json_save_var("fog_distance", env_fog_distance)
		json_save_var("fog_size", env_fog_size)
		json_save_var_bool("ground_show", env_ground_show)
		json_save_var_bool("wind", env_wind)
		json_save_var_bool("volume", env_volume)
		json_save_var("volume_density", env_volume_density)
		json_save_var("volume_quality", env_volume_quality)
		json_save_var("sunlight_volume_strength", env_sunlight_volume_strength)
		json_save_var_bool("godray_show", env_godray_show)
		json_save_var("godray_strength", env_godray_strength)
	json_save_object_done()

	json_save_object_start("render")
		json_save_var("preset_standard", project_render_preset[e_renderer.STANDARD])
		json_save_var("preset_realistic", project_render_preset[e_renderer.REALISTIC])
		json_save_var("samples", project_render_samples)
		json_save_var_bool("shadows", project_render_shadows)
		json_save_var_bool("ssao", project_render_ssao)
		json_save_var_bool("indirect", project_render_indirect)
		json_save_var_bool("reflections", project_render_reflections)
		json_save_var_bool("glow", project_render_glow)
		json_save_var("glow_radius", project_render_glow_radius)
		json_save_var("glow_intensity", project_render_glow_intensity)
		json_save_var("exposure", project_render_exposure)
		json_save_var("gamma", project_render_gamma)
		json_save_var("tonemapper", render_tonemapper_names[project_render_tonemapper])
		json_save_var("bend_style", project_bend_style)
	json_save_object_done()

	json_save_object_start("timeline")
		json_save_var("frame", timeline_marker)
		json_save_var("length", timeline_length)
		json_save_var("tempo", project_tempo)
		if (timeline_region_start != null)
		{
			json_save_var("region_start", timeline_region_start)
			json_save_var("region_end", timeline_region_end)
		}
	json_save_object_done()
}
