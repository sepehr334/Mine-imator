/// @desc Changes the model or block of an object, its states, armor and banner. Only checks the request when apply is false.
/// @arg timeline
/// @arg map
/// @arg apply

function api_change_asset(tl, map, apply)
{
	var newname, hasstate, hasarmor, hasbanner, obj, isblock, asset, state, armor;
	newname = value_get_string(map[?"asset"])
	hasstate = ds_map_valid(map[?"state"])
	hasarmor = ds_map_valid(map[?"armor"])
	hasbanner = ds_map_valid(map[?"banner"])
	if (newname = "" && !hasstate && !hasarmor && !hasbanner)
		return null

	isblock = (tl.type = e_tl_type.BLOCK)
	if (tl.part_of != null || (!isblock && tl.type != e_tl_type.CHARACTER && tl.type != e_tl_type.EQUIPMENT && tl.type != e_tl_type.SPECIAL_BLOCK))
		return api_error("Only characters, equipment, blocks and special blocks have an asset and states that can be changed")

	obj = (tl.has_temp ? tl.temp : tl)
	armor = null

	// A new asset starts with its default states, the same one keeps the others
	if (isblock)
	{
		if (newname = "")
			newname = obj.block_name
		else if (ds_list_find_index(bench_settings.block_picker.list, newname) < 0)
			return api_error("Unknown block \"" + newname + "\"")

		asset = mc_assets.block_name_map[?newname]
		if (is_undefined(asset))
			return api_error("The states of this block can't be changed")

		state = api_get_state(asset, map[?"state"], (newname = obj.block_name ? obj.block_state : null))
	}
	else
	{
		if (newname = "")
			newname = obj.model_name
		else
		{
			var picker = bench_settings.special_block_picker;
			if (tl.type = e_tl_type.CHARACTER)
				picker = bench_settings.char_picker
			else if (tl.type = e_tl_type.EQUIPMENT)
				picker = bench_settings.equipment_picker

			if (ds_list_find_index(picker.list, newname) < 0)
				return api_error("No model of this type of object is named \"" + newname + "\"")
		}

		asset = mc_assets.model_name_map[?newname]
		if (is_undefined(asset))
			return api_error("The states of this model can't be changed")

		state = api_get_state(asset, map[?"state"], (newname = obj.model_name ? obj.model_state : null))
	}

	if (hasarmor)
	{
		if (isblock || newname != "armor")
			return api_error("Only the equipment armor has dyes and trims")
		armor = api_get_armor(obj.armor_array, map[?"armor"])
	}

	var bannercolor, bannerpatterns, bannercolors, layers;
	bannercolor = c_white
	bannerpatterns = []
	bannercolors = []
	if (hasbanner)
	{
		if (isblock || newname != obj.model_name || obj.pattern_type = "")
			return api_error("Only banners and shields have a banner that can be changed")

		bannercolor = obj.pattern_base_color
		bannerpatterns = array_copy_1d(obj.pattern_pattern_list)
		bannercolors = array_copy_1d(obj.pattern_color_list)

		if (!is_undefined(ds_map_find_value(map[?"banner"], "color")))
			bannercolor = api_get_color(ds_map_find_value(map[?"banner"], "color"), "The banner color")

		layers = ds_map_find_value(map[?"banner"], "layers")
		if (!is_undefined(layers))
		{
			if (!ds_list_valid(layers) || ds_list_size(layers) > 16)
				return api_error("The layers of a banner must be a list of at most 16")

			bannerpatterns = []
			bannercolors = []
			for (var l = 0; l < ds_list_size(layers); l++)
			{
				var layer = layers[|l];
				if (!ds_map_valid(layer) || ds_list_find_index(minecraft_pattern_list, value_get_string(layer[?"pattern"])) < 0)
					return api_error("Unknown banner pattern. See list_assets with the kind banner_pattern")

				array_add(bannerpatterns, value_get_string(layer[?"pattern"]))
				array_add(bannercolors, api_get_color(layer[?"color"], "The color of a layer"))
			}
		}
	}

	if (api_error_text != "" || !apply)
		return null

	temp_edit = (tl.has_temp ? tl.temp : null)
	obj_edit = obj

	if (isblock)
		action_lib_block_name(newname, state)
	else
	{
		if (newname != obj.model_name)
			action_lib_model_name(newname, state)
		else if (hasstate || hasarmor)
		{
			if (hasarmor)
				action_lib_model_state(state, armor)
			else
				action_lib_model_state(state)
		}

		// Changing the model can select something else
		if (hasbanner)
		{
			obj_edit = obj
			action_lib_model_pattern(bannercolor, bannerpatterns, bannercolors)
		}
	}
}
