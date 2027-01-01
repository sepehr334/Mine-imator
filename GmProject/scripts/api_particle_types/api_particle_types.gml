/// @desc Lists, adds, duplicates, removes or changes the types of particles in a spawner.
/// @arg map

function api_particle_types(map)
{
	var tl, action, options, ptype, names, values, temp;
	tl = api_get_timeline(map)
	if (tl = null)
		return null

	if (tl.type != e_tl_type.PARTICLE_SPAWNER || !tl.has_temp)
		return api_error("The object is not a particle spawner")

	temp = tl.temp
	action = value_get_string(map[?"action"], "list")
	options = map[?"options"]
	ptype = null
	names = []
	values = []

	if (action != "list" && action != "add" && action != "duplicate" && action != "remove" && action != "set")
		return api_error("Unknown action \"" + action + "\"")

	if (action != "list" && action != "add")
	{
		ptype = api_find_particle_type(temp, map[?"type"])
		if (ptype = null)
			return null
	}

	if (action = "remove" && ds_list_size(temp.pc_type_list) < 2)
		return api_error("A spawner needs at least one type of particle")

	if (action = "set" && !ds_map_valid(options))
		return api_error("The options are missing")

	// Check everything before changing the project
	if (action != "list" && action != "remove" && ds_map_valid(options))
	{
		var key = ds_map_find_first(options);
		while (!is_undefined(key))
		{
			var option = api_option_map[?"particle/" + key];
			if (is_undefined(option))
				return api_error("Unknown option \"" + key + "\". See list_options with the target particle")

			var val = api_option_parse(key, option, options[?key]);
			if (api_error_text != "")
				return null

			// Other types share the rest of the amount
			if (key = "spawn_rate" && val != 100 && ds_list_size(temp.pc_type_list) + (action = "set" ? 0 : 1) < 2)
				return api_error("The spawn_rate of the only type of particle must be 1")

			array_add(names, key)
			array_add(values, val, false)
			key = ds_map_find_next(options, key)
		}

		// The second image only exists in packs
		var sheet, image;
		sheet = (ptype != null ? ptype.sprite_tex : project_pack_res)
		image = (ptype != null ? ptype.sprite_tex_image : 0)
		for (var i = 0; i < array_length(names); i++)
		{
			if (names[i] = "sprite_tex")
				sheet = values[i]
			else if (names[i] = "sprite_tex_image")
				image = values[i]
		}

		if (image = 1 && res_eval(sheet).type = e_res_type.PARTICLE_SHEET)
			return api_error("A particle sheet only has the sprite_tex_image 0")
	}

	if (action != "list")
	{
		// Objects used as particles need a template
		for (var i = 0; i < array_length(names); i++)
		{
			if (names[i] != "source" || values[i] = particle_sheet || values[i] = particle_template)
				continue

			var src = values[i];
			if (!src.has_temp)
			{
				api_select(src)
				action_tl_create_temp()
				if (!src.has_temp)
					return api_error("This object can't be used as a particle")
			}

			values[i] = src.temp
		}

		api_select(tl)
		temp_edit = temp
		obj_edit = temp
		tab_object_editor_update_ptype_list()
		ptype_edit = ptype

		if (action = "add")
			action_lib_pc_type_add()
		else if (action = "duplicate")
			action_lib_pc_type_duplicate()
		else if (action = "remove")
		{
			action_lib_pc_type_remove()
			ptype_edit = null
		}

		if (action != "remove")
			ptype = ptype_edit

		// The second image is set after the texture and the first one before it, since not every texture has both
		for (var p = 0; p < 3; p++)
		{
			for (var i = 0; i < array_length(names); i++)
			{
				var turn = 1;
				if (names[i] = "sprite_tex_image")
					turn = (values[i] = 0 ? 0 : 2)
				if (turn != p)
					continue

				var option, val;
				option = api_option_map[?"particle/" + names[i]]
				val = values[i]

				if (option[1] = "vec3" || option[1] = "bool3")
				{
					for (var a = X; a <= Z; a++)
					{
						axis_edit = a
						if (option[1] = "vec3")
							script_execute(option[0], val[a], false)
						else
							script_execute(option[0], val[a])
					}
					axis_edit = X
				}
				else if (option[1] = "number")
					script_execute(option[0], val, false)
				else
					script_execute(option[0], val)
			}
		}

		// Show the change in the frames that were already played
		with (temp)
			temp_particles_restart()

		project_update_counts()
		render_samples = -1
	}

	api_reply_start()
	if (action != "list" && action != "remove")
		json_save_var("type", ptype.save_id)

	with (temp)
		project_save_particles()
}
