/// @arg resource

function api_write_resource(res)
{
	json_save_object_start()
		json_save_var("id", res.save_id)
		json_save_var("type", res_type_name_list[|res.type])
		json_save_var("file", json_string_encode(res.filename))
		json_save_var_bool("ready", res.ready)
	json_save_object_done()
}
