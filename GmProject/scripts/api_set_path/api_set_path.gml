/// @desc Sets the points of a path. Points are added or removed when needed.
/// @arg map

function api_set_path(map)
{
	var tl, pointlist, positions, points, amount;
	tl = api_find_timeline(map[?"id"])
	if (tl = null)
		return null

	if (tl.type != e_tl_type.PATH)
		return api_error("The object is not a path")

	pointlist = map[?"points"]
	if (!ds_list_valid(pointlist) || ds_list_size(pointlist) < 2 || ds_list_size(pointlist) > 500)
		return api_error("A path needs from 2 to 500 points")

	positions = []
	for (var i = 0; i < ds_list_size(pointlist); i++)
		array_add(positions, api_get_vec3(pointlist[|i], null), false)

	if (api_error_text != "")
		return null

	points = []
	for (var i = 0; i < ds_list_size(tl.tree_list); i++)
		if (tl.tree_list[|i].type = e_tl_type.PATH_POINT)
			array_add(points, tl.tree_list[|i])

	amount = array_length(positions)
	for (var i = 0; i < amount; i++)
	{
		var point, pos;
		pos = positions[i]

		if (i < array_length(points))
			point = points[i]
		else
		{
			api_select(tl)
			action_tl_path_point_add()
			point = tl_edit
		}

		api_apply_values(point, [ [ e_value.POS_X, pos[X] ], [ e_value.POS_Y, pos[Y] ], [ e_value.POS_Z, pos[Z] ] ])
	}

	for (var i = amount; i < array_length(points); i++)
	{
		api_select(points[i])
		list_item_value = null
		action_tl_remove()
	}

	with (tl)
		path_update = true

	tl_update_list()
	tl_update_matrix()
	app_update_animate()

	api_reply_start()
	json_save_var("length", tl.path_length)
	api_write_timeline(tl, "object")
}
