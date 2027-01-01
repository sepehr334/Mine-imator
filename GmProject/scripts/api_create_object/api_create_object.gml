/// @desc Creates an object through the workbench, so it behaves exactly like one created by hand.
/// @arg map

function api_create_object(map)
{
	var typename, tab, lighttype, shapetype, assetname, asset, state, slot, res;
	typename = value_get_string(map[?"type"])
	assetname = value_get_string(map[?"asset"])
	tab = null
	lighttype = null
	shapetype = null
	asset = null
	state = null
	slot = null
	res = null

	switch (typename)
	{
		case "character":		tab = e_bench_tab.CHARACTER; break
		case "equipment":		tab = e_bench_tab.EQUIPMENT; break
		case "special_block":	tab = e_bench_tab.SPECIAL_BLOCK; break
		case "block":			tab = e_bench_tab.BLOCK; break
		case "item":			tab = e_bench_tab.ITEM; break
		case "model":			tab = e_bench_tab.MODEL; break
		case "text":			tab = e_bench_tab.TEXT; break
		case "camera":			tab = e_bench_tab.CAMERA; break
		case "camera_effect":	tab = e_bench_tab.CAMERA_EFFECT; break
		case "path":			tab = e_bench_tab.PATH; break
		case "environment":		tab = e_bench_tab.ENVIRONMENT; break
		case "audio":			tab = e_bench_tab.AUDIO_TRACK; break
		case "point_light":		tab = e_bench_tab.LIGHT_SOURCE; lighttype = e_tl_type.POINT_LIGHT; break
		case "spot_light":		tab = e_bench_tab.LIGHT_SOURCE; lighttype = e_tl_type.SPOT_LIGHT; break
		case "area_light":		tab = e_bench_tab.LIGHT_SOURCE; lighttype = e_tl_type.AREA_LIGHT; break
		case "cube":			tab = e_bench_tab.SHAPE; shapetype = e_shape_type.CUBE; break
		case "cone":			tab = e_bench_tab.SHAPE; shapetype = e_shape_type.CONE; break
		case "cylinder":		tab = e_bench_tab.SHAPE; shapetype = e_shape_type.CYLINDER; break
		case "sphere":			tab = e_bench_tab.SHAPE; shapetype = e_shape_type.SPHERE; break
		case "surface":			tab = e_bench_tab.SHAPE; shapetype = e_shape_type.SURFACE; break
		case "folder":			break
		default:				return api_error("Unknown object type \"" + typename + "\"")
	}

	// Check everything before changing the project
	if (tab = e_bench_tab.CHARACTER || tab = e_bench_tab.EQUIPMENT || tab = e_bench_tab.SPECIAL_BLOCK)
	{
		var picker;
		if (tab = e_bench_tab.CHARACTER)
		{
			picker = bench_settings.char_picker
			if (assetname = "")
				assetname = default_model
		}
		else if (tab = e_bench_tab.EQUIPMENT)
		{
			picker = bench_settings.equipment_picker
			if (assetname = "")
				assetname = default_equipment
		}
		else
		{
			picker = bench_settings.special_block_picker
			if (assetname = "")
				assetname = default_special_block
		}

		if (ds_list_find_index(picker.list, assetname) < 0)
			return api_error("Unknown " + typename + " \"" + assetname + "\"")

		asset = mc_assets.model_name_map[?assetname]
		state = api_get_state(asset, map[?"state"])
	}
	else if (tab = e_bench_tab.BLOCK)
	{
		if (ds_list_find_index(bench_settings.block_picker.list, assetname) < 0)
			return api_error("Unknown block \"" + assetname + "\"")

		asset = mc_assets.block_name_map[?assetname]
		state = api_get_state(asset, map[?"state"])
	}
	else if (tab = e_bench_tab.ITEM)
	{
		if (!string_contains(assetname, "/"))
			assetname = "item/" + assetname

		slot = minecraft_assets_texture_picker_slot_find(assetname, mc_assets.item_texture_list)
		if (slot < 0)
			return api_error("Unknown item \"" + assetname + "\"")
	}
	else if (tab = e_bench_tab.MODEL)
	{
		res = save_id_find(assetname)
		if (res = null || res.object_index != obj_resource || res.type != e_res_type.MODEL)
			return api_error("The asset must be the id of an imported model")
	}

	else if (tab = e_bench_tab.TEXT && value_get_string(map[?"font"]) != "")
	{
		res = save_id_find(value_get_string(map[?"font"]))
		if (res = null || res.object_index != obj_resource || res.type != e_res_type.FONT)
			return api_error("The font must be the id of an imported font")
	}
	
	var par, pos, rot, sca, pairs;
	par = app
	if (value_get_string(map[?"parent"]) != "")
		par = api_find_timeline(map[?"parent"])

	pos = api_get_vec3(map[?"position"], null)
	rot = api_get_vec3(map[?"rotation"], null)
	sca = api_get_vec3(map[?"scale"], null)
	
	if (tab = e_bench_tab.CAMERA_EFFECT)
	{
		var effects = [ "fade", "shake", "dof", "bloom", "lens_dirt", "grain", "vignette", "chromatic_aberration", "distort", "light_management", "color_correction", "motion_blur", "vhs", "pixelate" ];
		for (var i = 0; i < array_length(effects); i++)
			if (effects[i] = assetname)
				slot = i
		
		if (slot = null)
			return api_error("Unknown camera effect \"" + assetname + "\"")
		
		if (par != null && par != app && par.type != e_tl_type.CAMERA)
			return api_error("The parent of a camera effect must be a camera")
	}
	
	pairs = api_parse_values(map[?"values"])

	if (api_error_text != "")
		return null

	// Create
	api_select(null)
	api_created_tl = null

	if (tab = null)
	{
		action_tl_folder()
		api_created_tl = tl_edit
	}
	else
	{
		// Selecting the active tab again would create an object
		bench_tab = e_bench_tab.PROJECT

		if (lighttype != null)
			bench_settings.light_type = lighttype

		if (shapetype != null)
			bench_settings.shape_type = shapetype

		bench_tab_select(tab, true)

		if (tab = e_bench_tab.CHARACTER || tab = e_bench_tab.EQUIPMENT || tab = e_bench_tab.SPECIAL_BLOCK)
			action_bench_model_name(assetname, state)
		else if (tab = e_bench_tab.BLOCK)
			action_bench_block_name(assetname, state)
		else if (tab = e_bench_tab.ITEM)
			action_bench_item_slot(slot)
		else if (tab = e_bench_tab.TEXT)
		{
			bench_settings.text = value_get_string(map[?"text"])
			bench_settings.text_font = (res != null ? res : project_pack_res)
		}
		else if (tab = e_bench_tab.MODEL)
			action_bench_model(res)
		else if (tab = e_bench_tab.CAMERA_EFFECT)
		{
			bench_settings.camera_effect_type = slot
			bench_settings.camera_effect_camera = par
		}

		action_bench_create()
	}

	var tl, hobj;
	tl = api_created_tl
	hobj = history[0]

	if (tl = null)
		return api_error("The object could not be created")

	// Save the placement in the creation itself, so undo and redo treat it as one step
	with (tl)
	{
		if (pos != null)
		{
			tl_value_set_vec3(e_value.POS_X, pos)
			tl_value_set_vec3(e_value.POS_X, pos, true)
		}

		if (rot != null)
		{
			tl_value_set_vec3(e_value.ROT_X, rot)
			tl_value_set_vec3(e_value.ROT_X, rot, true)
		}

		if (sca != null)
		{
			tl_value_set_vec3(e_value.SCA_X, sca)
			tl_value_set_vec3(e_value.SCA_X, sca, true)
		}

		if (par != app)
			tl_set_parent(par)

		update_matrix = true
	}

	if (tab != null)
	{
		with (hobj)
		{
			tl_value_copy_vec3(e_value.POS_X, value_default, tl.value_default)
			tl_value_copy_vec3(e_value.ROT_X, value_default, tl.value_default)
			tl_value_copy_vec3(e_value.SCA_X, value_default, tl.value_default)
			parent_save_id = save_id_get(par)
		}
	}

	tl_update_list()
	tl_update_matrix()

	if (value_get_string(map[?"name"]) != "")
	{
		api_select(tl)
		action_tl_name(value_get_string(map[?"name"]))
	}

	if (tab != null)
	{
		// Saved in the creation too, and without adding a keyframe
		for (var i = 0; i < array_length(pairs); i++)
		{
			var pair, val;
			pair = pairs[i]
			val = tl_value_clamp(pair[0], pair[1])
			tl.value[pair[0]] = val
			tl.value_default[pair[0]] = val
			hobj.api_value_ids[i] = pair[0]
			hobj.api_values[i] = tl_value_get_save_id(pair[0], val)
		}
		
		with (tl)
			update_matrix = true
		
		tl_update_matrix()
		project_update_counts()
	}
	else
		api_apply_values(tl, pairs)
	
	api_select(tl)
	tl_update_list()

	api_reply_start()
	api_write_timeline(tl, "object")
}
