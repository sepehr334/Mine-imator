/// @desc Parts of a model need different names.
/// @arg name

function bbmodel_get_name(name)
{
	var result, number;
	result = name
	number = 2
	while (!is_undefined(bbmodel_name_map[?result]))
	{
		result = name + " " + string(number)
		number++
	}

	bbmodel_name_map[?result] = true
	return result
}
