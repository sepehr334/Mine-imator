/// @desc Reads a map of value names into a list of [ valueid, value ] pairs. Nothing is changed if a value is invalid.
/// @arg map

function api_parse_values(map)
{
	var pairs, key, vid, val;
	pairs = []

	if (!ds_map_valid(map))
		return pairs

	key = ds_map_find_first(map)
	while (!is_undefined(key))
	{
		vid = ds_list_find_index(value_name_list, string_upper(key))
		if (vid < 0)
		{
			api_error("Unknown value \"" + key + "\"")
			return pairs
		}

		val = api_parse_value(vid, map[?key])
		if (api_error_text != "")
			return pairs

		array_add(pairs, [ vid, val ], false)
		key = ds_map_find_next(map, key)
	}

	return pairs
}
