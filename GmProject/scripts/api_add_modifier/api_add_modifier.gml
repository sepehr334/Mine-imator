/// @desc Adds a modifier to an object, such as a constraint, a limit or shaking, and sets its values.
/// @arg map

function api_add_modifier(map)
{
	var tl, modifiertype, modifier, pairs;
	tl = api_get_timeline(map)
	if (tl = null)
		return null

	modifiertype = ds_list_find_index(modifier_name_list, value_get_string(map[?"modifier"]))
	if (modifiertype < 0)
		return api_error("Unknown modifier \"" + value_get_string(map[?"modifier"]) + "\"")

	if (!tl_modifier_supported(tl, modifiertype))
		return api_error("This modifier can't be used with this type of object")

	pairs = api_parse_values(map[?"values"])
	if (api_error_text != "")
		return null

	for (var i = 0; i < array_length(pairs); i++)
		if (!tl_modifier_value_supported(modifiertype, pairs[i][0]))
			return api_error(value_name_list[|pairs[i][0]] + " doesn't belong to this modifier")

	modifier = tl_modifier_find(tl, modifiertype)
	if (modifier = null)
	{
		api_select(tl)
		action_tl_modifier_add(modifiertype)
		modifier = tl_modifier_find(tl, modifiertype)
	}

	if (modifier = null)
		return api_error("The modifier could not be added")

	if (array_length(pairs) > 0)
		api_apply_values(modifier, pairs)

	tl_modifier_apply(tl)
	tl_update_matrix()
	api_reply_start()
	api_write_timeline(modifier, "object")
}
