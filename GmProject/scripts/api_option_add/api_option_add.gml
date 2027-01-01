/// @desc Adds an option that can be changed by the set_options command.
/// @arg name
/// @arg script
/// @arg kind
/// @arg [minimum]
/// @arg [maximum]
/// @arg [scale]

function api_option_add(name, script, kind, a = null, b = null, scale = 1)
{
	api_option_map[?name] = [ script, kind, a, b, scale ]
	ds_list_add(api_option_list, name)
}
