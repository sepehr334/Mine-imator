/// @arg map

function api_import_asset(map)
{
	var fn, ext, kind, restype, oldres, oldtl;
	fn = string_replace_all(value_get_string(map[?"path"]), "\\", "/")
	kind = value_get_string(map[?"kind"])
	ext = string_lower(filename_ext(fn))
	restype = null

	if (!file_exists_lib(fn))
		return api_error("No file was found at this path")

	switch (ext)
	{
		case ".png":
		case ".jpg":
		case ".jpeg":
		case ".mp4":
		case ".mov":
		case ".mkv":
		case ".webm":
		case ".avi":
		{
			if (media_is_video(fn) && kind != "texture")
				return api_error("A video needs the kind texture")

			if (kind = "skin")
				restype = e_res_type.SKIN
			else if (kind = "texture")
				restype = e_res_type.TEXTURE
			else if (kind = "block_sheet")
				restype = e_res_type.BLOCK_SHEET
			else if (kind = "particle_sheet")
				restype = e_res_type.PARTICLE_SHEET
			else
				return api_error("An image needs the kind skin, texture, block_sheet or particle_sheet")

			break
		}

		case ".miobject":
		case ".miparticles":
		case ".zip":
		case ".schematic":
		case ".schem":
		case ".nbt":
		case ".litematic":
		case ".blocks":
		case ".mimodel":
		case ".bbmodel":
		case ".json":
		case ".mp3":
		case ".wav":
		case ".ogg":
		case ".flac":
		case ".wma":
		case ".m4a":
		case ".ttf":
			break

		default:
			return api_error("Files of the type \"" + ext + "\" can't be imported")
	}

	oldres = ds_list_create()
	oldtl = ds_list_create()

	with (obj_resource)
		ds_list_add(oldres, id)

	with (obj_timeline)
		ds_list_add(oldtl, id)

	if (restype != null)
		action_res_image_load(fn, restype)
	else
		asset_load(fn)

	tl_update_list()

	if (api_error_text = "")
	{
		api_reply_start()
		json_save_array_start("resources")

		for (var i = 0; i < ds_list_size(res_list.list); i++)
			if (ds_list_find_index(oldres, res_list.list[|i]) < 0)
				api_write_resource(res_list.list[|i])

		json_save_array_done()
		json_save_array_start("objects")

		for (var i = 0; i < ds_list_size(project_timeline_list); i++)
		{
			var tl = project_timeline_list[|i];
			if (tl.part_of = null && ds_list_find_index(oldtl, tl) < 0)
				api_write_timeline(tl)
		}

		json_save_array_done()
	}

	ds_list_destroy(oldres)
	ds_list_destroy(oldtl)
}
