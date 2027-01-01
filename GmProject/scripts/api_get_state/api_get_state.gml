/// @desc Combines the default state of a model or block with the requested states.
/// @arg asset
/// @arg map
/// @arg [states]

function api_get_state(asset, map, base = null)
{
	var state, key, values, val;
	state = array_copy_1d(is_array(base) ? base : asset.default_state)

	if (!ds_map_valid(map))
		return state

	key = ds_map_find_first(map)
	while (!is_undefined(key))
	{
		values = undefined
		if (asset.states_map != null)
			values = asset.states_map[?key]

		if (is_undefined(values))
		{
			api_error("\"" + asset.name + "\" has no state named \"" + key + "\"")
			return state
		}

		val = map[?key]
		if (is_bool(val))
			val = (val ? "true" : "false")
		else if (is_real(val))
			val = string_decimals(val)

		if (!array_contains(values.value_name, val))
		{
			api_error("The state \"" + key + "\" has no value \"" + val + "\"")
			return state
		}

		state_vars_set_value(state, key, val)
		key = ds_map_find_next(map, key)
	}

	return state
}
