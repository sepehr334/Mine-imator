/// @desc Changes options of an object, the environment or the renderer. Nothing is changed if one is invalid.
/// @arg map

function api_set_options(map)
{
	var target, tl, options, names, values, key, renderer;
	target = value_get_string(map[?"target"], "object")
	tl = null
	options = map[?"options"]
	names = []
	values = []
	renderer = e_renderer.STANDARD

	if (!ds_map_valid(options))
		return api_error("The options are missing")

	if (target = "object")
	{
		tl = api_get_timeline(map)
		if (tl = null)
			return null
	}
	else if (target = "render")
	{
		if (value_get_string(map[?"renderer"], "standard") = "realistic")
		{
			if (trial_version)
				return api_error("The realistic renderer is not available in the trial version")

			renderer = e_renderer.REALISTIC
		}
	}
	else if (target != "environment")
		return api_error("Unknown target \"" + target + "\"")

	key = ds_map_find_first(options)
	while (!is_undefined(key))
	{
		var option = api_option_map[?target + "/" + key];
		if (is_undefined(option))
			return api_error("Unknown option \"" + key + "\". See list_options")

		if (tl != null && !api_option_supported(key, tl))
			return api_error("The option \"" + key + "\" can't be used with this type of object")

		var val = api_option_parse(key, option, options[?key]);
		if (api_error_text != "")
			return null

		array_add(names, key)
		array_add(values, val, false)
		key = ds_map_find_next(options, key)
	}

	if (tl != null)
		api_select(tl)
	else if (target = "render")
	{
		renderer_edit = renderer
		render_preset_edit = render_preset_map[?project_render_preset[renderer]]
	}

	for (var i = 0; i < array_length(names); i++)
	{
		var option, val;
		option = api_option_map[?target + "/" + names[i]]
		val = values[i]

		if (tl != null && api_option_is_template(names[i]))
		{
			if (!tl.has_temp)
			{
				action_tl_create_temp()
				if (!tl.has_temp)
					return api_error("The object can't be changed this way")
			}

			temp_edit = tl.temp
			obj_edit = tl.temp
		}

		if (option[1] = "vec3")
		{
			for (var a = X; a <= Z; a++)
			{
				axis_edit = a
				script_execute(option[0], val[a], false)
			}
			axis_edit = X
		}
		else if (option[1] = "number")
			script_execute(option[0], val, false)
		else
			script_execute(option[0], val)
	}

	tl_update_list()
	tl_update_matrix()
	project_update_counts()
	render_samples = -1
}
