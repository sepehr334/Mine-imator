/// @desc Reads a list of three numbers, or returns the default if it is not set.
/// @arg list
/// @arg default

function api_get_vec3(list, def)
{
	if (is_undefined(list))
		return def

	if (!ds_list_valid(list) || ds_list_size(list) != 3 || !is_real(list[|0]) || !is_real(list[|1]) || !is_real(list[|2]))
	{
		api_error("Positions, rotations and scales must be a list of three numbers")
		return def
	}

	return vec3(list[|0], list[|1], list[|2])
}
