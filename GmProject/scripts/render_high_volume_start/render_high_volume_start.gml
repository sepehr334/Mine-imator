/// @desc Finds the shapes filled with a medium and clears the light beams.

function render_high_volume_start()
{
	var zones, distances, amount;
	zones = []
	distances = []

	with (obj_timeline)
	{
		if (!volume || !type_is_shape(type) || type = e_tl_type.SURFACE)
			continue

		if (!value_inherit[e_value.VISIBLE] || hide || !mode_visible[renderer_current] || volume_density * value_inherit[e_value.ALPHA] <= 0)
			continue

		array_push(zones, id)
		array_push(distances, point3D_distance(point3D(matrix_render[MAT_X], matrix_render[MAT_Y], matrix_render[MAT_Z]), cam_from))
	}

	amount = min(array_length(zones), 8)
	render_volume_zones = amount
	render_volume_zone_matrix = []
	render_volume_zone_shape = array_create(32, 0)
	render_volume_zone_noise = array_create(32, 1)
	render_volume_zone_position = array_create(32, 0)
	render_volume_zone_color = array_create(32, 1)

	// Keep the nearest shapes, ordered from back to front
	for (var i = 7; i >= 0; i--)
	{
		if (i >= amount)
		{
			render_volume_zone_matrix[i] = MAT_IDENTITY
			continue
		}

		var nearest = -1;
		for (var j = 0; j < array_length(zones); j++)
			if (distances[j] >= 0 && (nearest < 0 || distances[j] < distances[nearest]))
				nearest = j

		distances[nearest] = -1

		with (zones[nearest])
		{
			var mat, size, color;
			mat = matrix_render
			size = (vec3_length(vec3(mat[0], mat[1], mat[2])) + vec3_length(vec3(mat[4], mat[5], mat[6])) + vec3_length(vec3(mat[8], mat[9], mat[10]))) / 3
			color = value_inherit[e_value.RGB_MUL]

			render_volume_zone_matrix[i] = (size > 0.0001 ? matrix_inverse_ext(mat) : MAT_IDENTITY)

			render_volume_zone_shape[i * 4] = (type = e_tl_type.CUBE ? 0 : (type = e_tl_type.SPHERE ? 1 : (type = e_tl_type.CYLINDER ? 2 : 3)))
			render_volume_zone_shape[i * 4 + 1] = clamp(volume_softness, 0, 1)
			render_volume_zone_shape[i * 4 + 2] = (size > 0.0001 ? volume_density * value_inherit[e_value.ALPHA] * 0.1 : 0)
			render_volume_zone_shape[i * 4 + 3] = volume_emission

			render_volume_zone_noise[i * 4] = clamp(volume_noise, 0, 1)
			render_volume_zone_noise[i * 4 + 1] = max(0.1, volume_noise_size)
			render_volume_zone_noise[i * 4 + 2] = volume_speed
			render_volume_zone_noise[i * 4 + 3] = string_length(save_id) * 7.3 + ord(string_char_at(save_id, 1)) + ord(string_char_at(save_id, 2)) * 1.7

			render_volume_zone_position[i * 4] = mat[MAT_X]
			render_volume_zone_position[i * 4 + 1] = mat[MAT_Y]
			render_volume_zone_position[i * 4 + 2] = mat[MAT_Z]
			render_volume_zone_position[i * 4 + 3] = size * 8

			render_volume_zone_color[i * 4] = color_get_red(color) / 255
			render_volume_zone_color[i * 4 + 1] = color_get_green(color) / 255
			render_volume_zone_color[i * 4 + 2] = color_get_blue(color) / 255
			render_volume_zone_color[i * 4 + 3] = 1
		}
	}

	render_volume_enabled = (amount > 0 || (env_volume && env_volume_density > 0))

	if (!render_volume_enabled)
		return 0

	render_surface_volume_light = surface_require(render_surface_volume_light, render_width, render_height, false, surface_rgba16float)
	surface_set_target(render_surface_volume_light)
	{
		draw_clear_alpha(c_black, 0)
	}
	surface_reset_target()
}
