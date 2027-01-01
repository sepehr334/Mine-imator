/// @desc Changes the name, parent or visibility of an object.
/// @arg map

function api_update_object(map)
{
	var tl, newname, newparent, par, hidden, pairs;
	tl = api_get_timeline(map)
	if (tl = null)
		return null
	
	pairs = api_parse_values(map[?"values"])
	api_change_asset(tl, map, false)
	
	if (api_error_text != "")
		return null

	newname = value_get_string(map[?"name"])
	newparent = map[?"parent"]
	par = null

	if (is_string(newparent))
	{
		if (tl.part_of != null)
			return api_error("Body parts can't be moved to another parent")

		par = app
		if (newparent != "")
		{
			par = api_find_timeline(newparent)
			if (par = null)
				return null

			if (par = tl)
				return api_error("An object can't be its own parent")
		}
	}

	api_select(tl)

	if (newname != "")
		action_tl_name(newname)

	if (par != null)
		action_tl_parent(par, -1)

	hidden = value_get_real(map[?"hidden"], tl.hide)
	if (hidden != tl.hide)
		action_tl_hide(tl)
	
	api_change_asset(tl, map, true)
	
	api_apply_values(tl, pairs)
	tl_update_matrix()

	tl_update_list()

	api_reply_start()
	api_write_timeline(tl, "object")
}
