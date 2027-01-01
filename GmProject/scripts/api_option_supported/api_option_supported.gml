/// @desc Returns whether an option can be used with the type of a timeline.
/// @arg name
/// @arg timeline

function api_option_supported(name, tl)
{
	var type = tl.type;

	if (string_copy(name, 1, 6) = "light_")
		return type_is_light(type)

	if (name = "audio_spatial" || string_copy(name, 1, 6) = "video_")
		return (type = e_tl_type.SURFACE || (name = "audio_spatial" && type = e_tl_type.AUDIO_TRACK))

	if (string_copy(name, 1, 6) = "audio_")
		return (type = e_tl_type.SURFACE || type = e_tl_type.AUDIO_TRACK)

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
