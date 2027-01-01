/// @desc Writes the model or block of an object with its states, and the types of particles of a spawner.
/// @arg timeline

function api_write_asset(tl)
{
	var obj = (tl.has_temp ? tl.temp : tl);

	if (tl.type = e_tl_type.BLOCK)
	{
		json_save_var("asset", obj.block_name)
		json_save_var_state_vars("state", obj.block_state)
	}
	else if (tl.type = e_tl_type.CHARACTER || tl.type = e_tl_type.EQUIPMENT || tl.type = e_tl_type.SPECIAL_BLOCK)
	{
		json_save_var("asset", obj.model_name)
		json_save_var_state_vars("state", obj.model_state)

		if (obj.model_name = "armor")
		{
			var pieces = [ "helmet", "chestplate", "leggings", "boots" ];
			json_save_object_start("armor")
			for (var p = 0; p < 4; p++)
			{
				json_save_var_color(pieces[p] + "_dye", obj.armor_array[p * 4 + 1])
				json_save_var(pieces[p] + "_trim_pattern", obj.armor_array[p * 4 + 2])
				json_save_var(pieces[p] + "_trim_material", obj.armor_array[p * 4 + 3])
			}
			json_save_object_done()
		}

		if (obj.pattern_type != "")
		{
			json_save_object_start("banner")
			json_save_var_color("color", obj.pattern_base_color)
			json_save_array_start("layers")
			for (var p = 0; p < array_length(obj.pattern_pattern_list); p++)
			{
				json_save_object_start()
				json_save_var("pattern", obj.pattern_pattern_list[p])
				json_save_var_color("color", obj.pattern_color_list[p])
				json_save_object_done()
			}
			json_save_array_done()
			json_save_object_done()
		}
	}
	else if (tl.type = e_tl_type.PARTICLE_SPAWNER && tl.has_temp)
	{
		json_save_array_start("particle_types")
		for (var t = 0; t < ds_list_size(obj.pc_type_list); t++)
		{
			json_save_object_start()
			json_save_var("id", obj.pc_type_list[|t].save_id)
			json_save_var("name", json_string_encode(obj.pc_type_list[|t].name))
			json_save_var("spawn_rate", obj.pc_type_list[|t].spawn_rate)
			json_save_object_done()
		}
		json_save_array_done()
	}
}
