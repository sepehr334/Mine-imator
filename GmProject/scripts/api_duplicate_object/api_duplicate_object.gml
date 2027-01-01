/// @arg map

function api_duplicate_object(map)
{
	var tl, copytl, pos;
	tl = api_find_timeline(map[?"id"])
	if (tl = null)
		return null

	if (tl.part_of != null)
		return api_error("Body parts can't be duplicated")

	pos = api_get_vec3(map[?"position"], null)
	if (api_error_text != "")
		return null

	api_select(tl)
	list_item_value = null
	action_tl_duplicate()
	copytl = tl.copy

	if (copytl = null || !instance_exists(copytl))
		return api_error("The object could not be duplicated")

	if (value_get_string(map[?"name"]) != "")
	{
		api_select(copytl)
		action_tl_name(value_get_string(map[?"name"]))
	}

	if (pos != null)
		api_apply_values(copytl, [ [ e_value.POS_X, pos[X] ], [ e_value.POS_Y, pos[Y] ], [ e_value.POS_Z, pos[Z] ] ])

	tl_update_list()
	tl_update_matrix()

	api_reply_start()
	api_write_timeline(copytl, "object")
}
