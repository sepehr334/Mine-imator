/// @desc Saves the groups of a list as parts.
/// @arg list
/// @arg origin
/// @arg root

function bbmodel_save_children(list, origin, root)
{
	// Cubes outside of any group need a part too
	if (root)
	{
		var loose = false;
		for (var i = 0; i < ds_list_size(list); i++)
			if (is_string(list[|i]) && !is_undefined(bbmodel_element_map[?list[|i]]))
				loose = true

		if (loose)
		{
			json_save_object_start()
			json_save_var("name", bbmodel_get_name("model"))
			bbmodel_save_array("position", vec3(0))
			bbmodel_save_shapes(list, origin)
			json_save_object_done()
		}
	}

	for (var i = 0; i < ds_list_size(list); i++)
	{
		if (is_string(list[|i]))
			continue

		var node, group, pos, rot;
		node = list[|i]
		group = bbmodel_group_map[?value_get_string(node[?"uuid"], "")]
		if (is_undefined(group))
			group = node

		pos = bbmodel_get_vec3(group[?"origin"])
		rot = bbmodel_get_vec3(group[?"rotation"])

		json_save_object_start()
		json_save_var("name", json_string_encode(bbmodel_get_name(value_get_string(group[?"name"], "part"))))
		bbmodel_save_array("position", bbmodel_get_position(vec3_sub(pos, origin)))
		if (rot[X] != 0 || rot[Y] != 0 || rot[Z] != 0)
			bbmodel_save_array("rotation", bbmodel_get_rotation(rot))

		if (ds_list_valid(node[?"children"]))
		{
			bbmodel_save_shapes(node[?"children"], pos)

			var parts = false;
			for (var c = 0; c < ds_list_size(node[?"children"]); c++)
				if (!is_string(ds_list_find_value(node[?"children"], c)))
					parts = true

			if (parts)
			{
				json_save_array_start("parts")
				bbmodel_save_children(node[?"children"], pos, false)
				json_save_array_done()
			}
		}

		json_save_object_done()
	}
}
