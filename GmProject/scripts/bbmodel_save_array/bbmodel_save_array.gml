/// @arg name
/// @arg values

function bbmodel_save_array(name, values)
{
	json_save_array_start(name)
	for (var i = 0; i < array_length(values); i++)
		json_save_array_value(values[i])
	json_save_array_done()
}
