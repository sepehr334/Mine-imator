/// @desc Returns whether an option can be used with the type of a timeline.
/// @arg name
/// @arg timeline

function api_option_supported(name, tl)
{
	var type = tl.type;

	if (string_copy(name, 1, 6) = "volume")
		return (type_is_shape(type) && type != e_tl_type.SURFACE)

	if (string_copy(name, 1, 13) = "light_texture")
		return (type = e_tl_type.SPOT_LIGHT)

	if (string_copy(name, 1, 6) = "light_")
		return (type = e_tl_type.POINT_LIGHT || type = e_tl_type.SPOT_LIGHT)

	if (string_copy(name, 1, 5) = "text_")
		return (type = e_tl_type.TEXT)

	if (string_copy(name, 1, 5) = "path_")
		return (type = e_tl_type.PATH)

	if (name = "model_file")
		return (type = e_tl_type.MODEL)

	if (string_copy(name, 1, 6) = "model_")
		return (type = e_tl_type.CHARACTER || type = e_tl_type.EQUIPMENT || type = e_tl_type.SPECIAL_BLOCK || type = e_tl_type.MODEL)

	if (string_copy(name, 1, 5) = "item_")
		return (type = e_tl_type.ITEM)

	if (string_copy(name, 1, 6) = "block_")
		return (type = e_tl_type.BLOCK)

	if (string_copy(name, 1, 6) = "shape_")
		return type_is_shape(type)

	if (string_copy(name, 1, 9) = "particle_")
		return (type = e_tl_type.PARTICLE_SPAWNER)

	return true
}
