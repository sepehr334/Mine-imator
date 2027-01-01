/// @desc Combines the dyes and trims of an armor with the requested changes.
/// @arg armor
/// @arg map

function api_get_armor(armor, map)
{
	var result, pieces, used;
	result = array_copy_1d(armor)
	pieces = [ "helmet", "chestplate", "leggings", "boots" ]
	used = 0

	for (var p = 0; p < 4; p++)
	{
		var dye, pattern, material;
		dye = map[?pieces[p] + "_dye"]
		pattern = map[?pieces[p] + "_trim_pattern"]
		material = map[?pieces[p] + "_trim_material"]

		if (!is_undefined(dye))
		{
			result[p * 4 + 1] = api_get_color(dye, pieces[p] + "_dye")
			used++
		}

		if (!is_undefined(pattern))
		{
			if (pattern != "none" && ds_list_find_index(minecraft_armor_trim_pattern_list, pattern) < 0)
				api_error("Unknown trim pattern. See list_assets with the kind trim_pattern")
			result[p * 4 + 2] = pattern
			used++
		}

		if (!is_undefined(material))
		{
			if (ds_list_find_index(minecraft_armor_trim_material_list, material) < 0)
				api_error("Unknown trim material. See list_assets with the kind trim_material")
			result[p * 4 + 3] = material
			used++
		}
	}

	if (used < ds_map_size(map))
		api_error("The armor only has a dye, trim_pattern and trim_material for helmet, chestplate, leggings and boots, such as helmet_dye")

	return result
}
