/// @desc Moves a character from one place to another with the walk or run cycle of the app.
/// @arg map

function api_walk(map)
{
	var tl, startframe, endframe, from, to, style, fn, rotstart, rotend;
	tl = api_find_timeline(map[?"id"])
	if (tl = null)
		return null

	if (tl.type != e_tl_type.CHARACTER)
		return api_error("Only characters can walk")

	startframe = value_get_real(map[?"start"], null)
	endframe = value_get_real(map[?"end"], null)
	if (startframe = null || endframe = null || startframe < 0 || round(endframe) <= round(startframe) || endframe > 1000000)
		return api_error("The end frame must be after the start frame")

	startframe = round(startframe)
	endframe = round(endframe)
	style = value_get_string(map[?"style"], "walk")
	from = api_get_vec3(map[?"from"], null)
	to = api_get_vec3(map[?"to"], null)
	rotstart = value_get_real(map[?"rotation"], null)
	rotend = rotstart

	if (api_error_text != "")
		return null

	if (from = null || to = null)
		return api_error("The places to walk from and to are missing")

	if (style != "walk" && style != "run")
		return api_error("The style must be walk or run")

	// Find the cycle of the model, same as app_update_tl_edit_select
	fn = load_assets_startup_dir + mc_loops_directory + tl.temp.model_file.name + "_" + style + ".miframes"
	if (!file_exists(fn))
		fn = load_assets_startup_dir + mc_loops_directory + tl.temp.model_name + "_" + style + ".miframes"

	if (!file_exists(fn))
		return api_error("This character has no " + style + " cycle, animate its parts instead")

	for (var k = 0; k < ds_list_size(tl.keyframe_list); k++)
		if (tl.keyframe_list[|k].position > startframe && tl.keyframe_list[|k].position < endframe)
			return api_error("The character already has keyframes between the start and end, remove them first")

	for (var p = 0; p < ds_list_size(tl.part_list); p++)
		for (var k = 0; k < ds_list_size(tl.part_list[|p].keyframe_list); k++)
			if (tl.part_list[|p].keyframe_list[|k].position >= startframe && tl.part_list[|p].keyframe_list[|k].position <= endframe)
				return api_error("The body parts already have keyframes between the start and end, remove them first")

	var linear = api_parse_value(e_value.TRANSITION, "linear");
	var startpairs = [ [ e_value.POS_X, from[X] ], [ e_value.POS_Y, from[Y] ], [ e_value.POS_Z, from[Z] ], [ e_value.TRANSITION, linear ] ];
	var endpairs = [ [ e_value.POS_X, to[X] ], [ e_value.POS_Y, to[Y] ], [ e_value.POS_Z, to[Z] ], [ e_value.TRANSITION, linear ] ];

	if (rotstart != null)
	{
		array_add(startpairs, [ e_value.ROT_Z, rotstart ], false)
		array_add(endpairs, [ e_value.ROT_Z, rotend ], false)
	}

	api_apply_values(tl, startpairs, startframe)
	api_apply_values(tl, endpairs, endframe)

	// Fill the time between the keyframes with the cycle
	var startlist = [];
	for (var k = 0; k < ds_list_size(tl.keyframe_list); k++)
		if (tl.keyframe_list[|k].position = startframe)
			array_add(startlist, tl.keyframe_list[|k])
	
	api_select(tl, startlist)

	app_update_tl_edit()
	timeline_settings_import_loop_tl = tl
	action_tl_load_loop(fn)
	timeline_settings_import_loop_tl = null

	api_select(tl)
	tl_update_length()
	api_seek(startframe)
	tl_update_list()

	api_reply_start()
	api_write_timeline(tl, "object")
}
