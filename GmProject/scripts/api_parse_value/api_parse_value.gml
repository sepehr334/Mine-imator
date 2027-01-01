/// @desc Converts a JSON value into the format of the given timeline value.
/// @arg valueid
/// @arg value

function api_parse_value(vid, val)
{
	var label = value_name_list[|vid];

	if (tl_value_is_bool(vid))
	{
		if (!is_bool(val) && !is_real(val))
			return api_error(label + " must be true or false")

		return (val ? true : false)
	}

	if (tl_value_is_color(vid))
	{
		if (!is_string(val) || string_length(string_replace(val, "#", "")) != 6)
			return api_error(label + " must be a color such as #FF8800")

		return hex_to_color(val)
	}

	if (tl_value_is_string(vid))
	{
		if (!is_string(val))
			return api_error(label + " must be a text")

		if (vid = e_value.TRANSITION && ds_list_find_index(transition_list, val) < 0)
			return api_error("Unknown transition \"" + val + "\"")

		if (vid = e_value.ENV_BIOME && find_biome(val) = null)
			return api_error("Unknown biome \"" + val + "\"")

		return val
	}

	if (tl_value_is_obj(vid))
	{
		if (!is_string(val) || val = "")
			return null

		if (val = "none" && tl_value_is_texture(vid))
			return 0

		var obj = save_id_find(val);
		if (obj = null)
			return api_error(label + " must be the id of an object or resource")

		return obj
	}

	if (vid = e_value.ITEM_NAME)
		return api_error("ITEM_NAME can't be set")

	if (is_bool(val))
		return (val ? 1 : 0)

	if (!is_real(val))
		return api_error(label + " must be a number")

	return val
}
