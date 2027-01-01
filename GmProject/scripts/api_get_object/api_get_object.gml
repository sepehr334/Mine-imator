/// @arg map

function api_get_object(map)
{
	var tl = api_get_timeline(map);
	if (tl = null)
		return null

	api_reply_start()
	api_write_timeline(tl, "object")
	api_write_asset(tl)

	// Only values that differ from the defaults are included
	project_save_values("values", tl.value, value_default)

	json_save_object_start("keyframe_values")

	for (var k = 0; k < ds_list_size(tl.keyframe_list); k++)
	{
		var kf = tl.keyframe_list[|k];
		project_save_values(string(kf.position), kf.value, tl.value_default)
	}

	json_save_object_done()
}
