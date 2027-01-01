/// @arg map

function api_list_assets(map)
{
	var kind, search, limit, list, amount;
	kind = value_get_string(map[?"kind"])
	search = string_lower(value_get_string(map[?"search"]))
	limit = clamp(value_get_real(map[?"limit"], 100), 1, 5000)
	list = null
	amount = 0

	switch (kind)
	{
		case "character":		list = bench_settings.char_picker.list; break
		case "equipment":		list = bench_settings.equipment_picker.list; break
		case "special_block":	list = bench_settings.special_block_picker.list; break
		case "block":			list = bench_settings.block_picker.list; break
		case "value":			list = value_name_list; break
		case "transition":		list = transition_list; break
		case "trim_pattern":	list = minecraft_armor_trim_pattern_list; break
		case "trim_material":	list = minecraft_armor_trim_material_list; break
		case "banner_pattern":	list = minecraft_pattern_list; break
		case "particle":		break
		case "item":			break
		case "biome":			break
		default:				return api_error("Unknown kind of asset \"" + kind + "\"")
	}

	api_reply_start()
	json_save_array_start("names")

	if (list != null)
	{
		for (var i = 0; i < ds_list_size(list); i++)
			amount = api_list_add(list[|i], search, amount, limit)
	}
	else if (kind = "item")
	{
		for (var s = 0; s < array_length(mc_assets.item_texture_list); s++)
		{
			list = mc_assets.item_texture_list[s]
			for (var i = 0; i < ds_list_size(list); i++)
				amount = api_list_add(list[|i], search, amount, limit)
		}
	}
	else if (kind = "particle")
	{
		for (var i = 0; i < ds_list_size(particle_template_list); i++)
			amount = api_list_add(particle_template_list[|i].name, search, amount, limit)
	}
	else
	{
		with (obj_biome)
			amount = api_list_add(name, search, amount, limit)
	}

	json_save_array_done()
	json_save_var("found", amount)
}
