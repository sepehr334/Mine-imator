/// @arg name

function api_set_shape_type(name)
{
	action_lib_shape_type(ds_list_find_index(temp_type_name_list, name))
}
