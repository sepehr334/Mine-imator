/// @arg map

function api_scene(map)
{
	var includeparts = value_get_real(map[?"include_parts"], false);

	api_reply_start()
	json_save_array_start("objects")

	for (var i = 0; i < ds_list_size(project_timeline_list); i++)
	{
		var tl = project_timeline_list[|i];
		if (tl.part_of = null || includeparts)
			api_write_timeline(tl)
	}

	json_save_array_done()

	json_save_array_start("resources")

	for (var i = 0; i < ds_list_size(res_list.list); i++)
		api_write_resource(res_list.list[|i])

	json_save_array_done()
}
