/// @desc Writes the available options with their allowed values.
/// @arg map

function api_list_options(map)
{
	var target = value_get_string(map[?"target"], "object");

	api_reply_start()
	json_save_object_start("options")

	for (var i = 0; i < ds_list_size(api_option_list); i++)
	{
		var name, option;
		name = api_option_list[|i]
		if (string_copy(name, 1, string_length(target) + 1) != target + "/")
			continue

		option = api_option_map[?name]
		json_save_object_start(string_delete(name, 1, string_length(target) + 1))
		json_save_var("kind", option[1])

		if (is_array(option[2]))
			json_save_var("choices", option[2])
		else if (option[1] = "number" || option[1] = "vec3")
		{
			json_save_var("min", option[2])
			json_save_var("max", option[3])
		}

		json_save_object_done()
	}

	json_save_object_done()
}
