/// @desc Lists the states of a model or block.
/// @arg map

function api_asset_info(map)
{
	var kind, assetname, asset;
	kind = value_get_string(map[?"kind"])
	assetname = value_get_string(map[?"name"])

	if (kind = "block")
		asset = mc_assets.block_name_map[?assetname]
	else
		asset = mc_assets.model_name_map[?assetname]

	if (is_undefined(asset))
		return api_error("Unknown asset \"" + assetname + "\"")

	api_reply_start()
	json_save_var("name", json_string_encode(asset.name))
	json_save_object_start("default_state")

	for (var i = 0; i < array_length(asset.default_state); i += 2)
		json_save_var(json_string_encode(asset.default_state[i]), json_string_encode(asset.default_state[i + 1]))

	json_save_object_done()
	json_save_object_start("states")

	if (asset.states_map != null)
	{
		var key = ds_map_find_first(asset.states_map);
		while (!is_undefined(key))
		{
			json_save_array_start(key)

			with (asset.states_map[?key])
				for (var v = 0; v < value_amount; v++)
					json_save_array_value(json_string_encode(value_name[v]))

			json_save_array_done()
			key = ds_map_find_next(asset.states_map, key)
		}
	}

	json_save_object_done()
}
