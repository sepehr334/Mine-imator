/// @arg list

function bbmodel_get_vec3(list)
{
	if (!ds_list_valid(list) || ds_list_size(list) < 3)
		return vec3(0)

	return vec3(value_get_real(list[|0], 0), value_get_real(list[|1], 0), value_get_real(list[|2], 0))
}
