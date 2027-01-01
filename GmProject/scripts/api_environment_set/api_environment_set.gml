/// @arg valueid
/// @arg value

function api_environment_set(vid, val)
{
	switch (vid)
	{
		case e_value.ENV_IMAGE_SHOW:					action_env_background_image_show(val); break
		case e_value.ENV_IMAGE_ROTATION:				action_env_background_image_rotation(val, false); break
		case e_value.ENV_SKY_MOON_PHASE:				action_env_sky_moon_phase(val); break
		case e_value.ENV_SKY_TIME:						action_env_sky_time(val, false); break
		case e_value.ENV_SKY_ROTATION:					action_env_sky_rotation(val, false); break
		case e_value.ENV_SUNLIGHT_STRENGTH:				action_env_sunlight_strength(val * 100, false); break
		case e_value.ENV_SUNLIGHT_SPECULAR_STRENGTH:	action_env_sunlight_specular_strength(val * 100, false); break
		case e_value.ENV_SUNLIGHT_ANGLE:				action_env_sunlight_angle(val, false); break
		case e_value.ENV_SKY_SUN_ANGLE:					action_env_sky_sun_angle(val, false); break
		case e_value.ENV_SKY_SUN_SCALE:					action_env_sky_sun_scale(val * 100, false); break
		case e_value.ENV_SKY_MOON_ANGLE:				action_env_sky_moon_angle(val, false); break
		case e_value.ENV_SKY_MOON_SCALE:				action_env_sky_moon_scale(val * 100, false); break
		case e_value.ENV_TWILIGHT:						action_env_twilight(val); break
		case e_value.ENV_SKY_CLOUDS_SHOW:				action_env_sky_clouds_show(val); break
		case e_value.ENV_SKY_CLOUDS_SPEED:				action_env_sky_clouds_speed(val * 100, false); break
		case e_value.ENV_SKY_CLOUDS_OFFSET_Y:			action_env_sky_clouds_offset_y(val, false); break
		case e_value.ENV_SKY_CLOUDS_OFFSET_Z:			action_env_sky_clouds_offset_z(val, false); break
		case e_value.ENV_GROUND_SHOW:					action_env_ground_show(val); break
		case e_value.ENV_BIOME:							action_env_biome(val); break
		case e_value.ENV_SKY_COLOR:						action_env_sky_color(val); break
		case e_value.ENV_SKY_CLOUDS_COLOR:				action_env_sky_clouds_color(val); break
		case e_value.ENV_SUNLIGHT_COLOR:				action_env_sunlight_color(val); break
		case e_value.ENV_AMBIENT_COLOR:					action_env_ambient_color(val); break
		case e_value.ENV_NIGHT_SKY_COLOR:				action_env_night_sky_color(val); break
		case e_value.ENV_NIGHT_SKY_CLOUDS_COLOR:		action_env_night_sky_clouds_color(val); break
		case e_value.ENV_NIGHT_SKY_STARS_COLOR:			action_env_night_sky_stars_color(val); break
		case e_value.ENV_NIGHT_COLOR:					action_env_night_color(val); break
		case e_value.ENV_FOG_SHOW:						action_env_fog_show(val); break
		case e_value.ENV_FOG_SKY:						action_env_fog_sky(val); break
		case e_value.ENV_FOG_CUSTOM_COLOR:				action_env_fog_color_custom(val); break
		case e_value.ENV_FOG_COLOR:						action_env_fog_color(val); break
		case e_value.ENV_FOG_CUSTOM_OBJECT_COLOR:		action_env_fog_custom_object_color(val); break
		case e_value.ENV_FOG_OBJECT_COLOR:				action_env_fog_object_color(val); break
		case e_value.ENV_FOG_DISTANCE:					action_env_fog_distance(val, false); break
		case e_value.ENV_FOG_SIZE:						action_env_fog_size(val, false); break
		case e_value.ENV_FOG_HEIGHT:					action_env_fog_height(val, false); break
		case e_value.ENV_WIND:							action_env_wind(val); break
		case e_value.ENV_WIND_SPEED:					action_env_wind_speed(val * 100, false); break
		case e_value.ENV_WIND_STRENGTH:					action_env_wind_strength(val, false); break
		case e_value.ENV_WIND_DIRECTION:				action_env_wind_direction(val, false); break
		case e_value.ENV_WIND_DIRECTIONAL_SPEED:		action_env_wind_directional_speed(val * 100, false); break
		case e_value.ENV_WIND_DIRECTIONAL_STRENGTH:		action_env_wind_directional_strength(val, false); break
		case e_value.ENV_SUNLIGHT_VOLUME_STRENGTH:		action_env_sunlight_volume_strength(val * 100, false); break
		case e_value.ENV_GODRAY_SHOW:					action_env_godray_show(val); break
		case e_value.ENV_GODRAY_STRENGTH:				action_env_godray_strength(val * 100, false); break
		case e_value.ENV_GODRAY_DENSITY:				action_env_godray_density(val * 100, false); break
		case e_value.ENV_VOLUME:				action_env_volume(val); break
		case e_value.ENV_VOLUME_COLOR:			action_env_volume_color(val); break
		case e_value.ENV_VOLUME_DENSITY:		action_env_volume_density(val * 100, false); break
		case e_value.ENV_VOLUME_SCATTERING:		action_env_volume_scattering(val * 100, false); break
		case e_value.ENV_VOLUME_SUN:			action_env_volume_sun(val * 100, false); break
		case e_value.ENV_VOLUME_LIGHTS:			action_env_volume_lights(val * 100, false); break
		case e_value.ENV_VOLUME_AMBIENT:		action_env_volume_ambient(val * 100, false); break
		case e_value.ENV_VOLUME_HEIGHT:			action_env_volume_height(val, false); break
		case e_value.ENV_VOLUME_FALLOFF:		action_env_volume_falloff(val, false); break
		case e_value.ENV_VOLUME_NOISE:			action_env_volume_noise(val * 100, false); break
		case e_value.ENV_VOLUME_NOISE_SIZE:		action_env_volume_noise_size(val, false); break
		case e_value.ENV_VOLUME_SPEED:			action_env_volume_speed(val, false); break
		case e_value.ENV_VOLUME_DISTANCE:		action_env_volume_distance(val, false); break
		case e_value.ENV_TEXTURE_ANI_SPEED:				action_env_texture_animation_speed(val * 100, false); break
		case e_value.ENV_BRIGHTNESS:					action_env_brightness(val * 100, false); break
		default: api_error(value_name_list[|vid] + " needs an object of the type environment")
	}
}
