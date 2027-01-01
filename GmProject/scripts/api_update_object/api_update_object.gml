/// @desc Changes the name, parent or visibility of an object.
/// @arg map

function api_update_object(map)
{
	var tl, newname, newparent, par, hidden, pairs, state;
	tl = api_get_timeline(map)
	if (tl = null)
		return null
	
	pairs = api_parse_values(map[?"values"])
	state = null
	
	if (ds_map_valid(map[?"state"]))
	{
		if (tl.part_of != null || (tl.type != e_tl_type.CHARACTER && tl.type != e_tl_type.EQUIPMENT))
			return api_error("Only the state of characters and equipment can be changed")
		
		state = api_get_state(mc_assets.model_name_map[?tl.temp.model_name], map[?"state"])
	}
	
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
	
	if (state != null)
	{
		temp_edit = tl.temp
		obj_edit = tl.temp
		action_lib_model_state(state)
	}
	
	api_apply_values(tl, pairs)
	tl_update_matrix()

	tl_update_list()

	api_reply_start()
	api_write_timeline(tl, "object")
}
