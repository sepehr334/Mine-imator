/// @desc Writes the description of a timeline.
/// @arg timeline
/// @arg [name]

function api_write_timeline(tl, objname = null)
{
	json_save_object_start(objname)

	with (tl)
	{
		json_save_var("id", save_id)
		json_save_var("type", tl_type_name_list[|type])
		json_save_var("name", json_string_encode(name != "" ? name : display_name))

		if (parent != app)
			json_save_var("parent", parent.save_id)

		if (part_of != null)
		{
			json_save_var("part", json_string_encode(model_part_name))
			json_save_var("part_of", part_of.save_id)
		}

		if (type = e_tl_type.MODIFIER)
			json_save_var("modifier", modifier_name_list[|modifier_type])

		json_save_var("position", tl_value_get_vec3(e_value.POS_X))
		json_save_var("world_position", world_pos)
		json_save_var("rotation", tl_value_get_vec3(e_value.ROT_X))
		json_save_var("scale", tl_value_get_vec3(e_value.SCA_X))
		json_save_var_bool("animated", animated)
		json_save_var_bool("hidden", hide)

		json_save_array_start("keyframes")
		for (var k = 0; k < ds_list_size(keyframe_list); k++)
			json_save_array_value(keyframe_list[|k].position)
		json_save_array_done()

		if (type = e_tl_type.PATH)
			json_save_var("path_length", path_length)

		if (part_list != null && ds_list_size(part_list) > 0)
		{
			json_save_array_start("parts")
			for (var p = 0; p < ds_list_size(part_list); p++)
				if (part_list[|p].type = e_tl_type.MODEL_PART)
					json_save_array_value(json_string_encode(part_list[|p].model_part_name))
			json_save_array_done()
		}
	}

	json_save_object_done()
}
