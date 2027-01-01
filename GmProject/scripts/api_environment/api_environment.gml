/// @desc Changes the sky, light, fog and ground. An environment object is animated, otherwise the project settings are used.
/// @arg map

function api_environment(map)
{
	var pairs, dim, frame, envtl;
	pairs = api_parse_values(map[?"values"])
	dim = value_get_string(map[?"dimension"])
	frame = value_get_real(map[?"frame"], null)

	if (api_error_text != "")
		return null

	if (dim != "" && dim != "overworld" && dim != "the_nether" && dim != "the_end")
		return api_error("Unknown dimension \"" + dim + "\"")

	for (var i = 0; i < array_length(pairs); i++)
	{
		var pair = pairs[i];
		if (pair[0] < e_value.ENV_IMAGE_SHOW || pair[0] > e_value.ENV_GODRAY_DENSITY)
			return api_error("Only values that start with ENV_ can be used for the environment")
	}

	envtl = null
	with (obj_timeline)
	{
		if (type = e_tl_type.ENVIRONMENT && !delete_ready)
		{
			envtl = id
			break
		}
	}

	if (envtl = null && frame != null)
		return api_error("Create an object of the type environment first to animate it")

	if (dim != "")
		action_env_dimension(dim)

	if (envtl != null)
	{
		var previous = timeline_marker;
		api_apply_values(envtl, pairs, frame)
		api_seek(previous)
	}
	else
	{
		for (var i = 0; i < array_length(pairs); i++)
		{
			var pair = pairs[i];
			api_environment_set(pair[0], pair[1])
		}
	}
}
