/// @desc Turns a Blockbench model into a .mimodel with one texture, and returns its filename. Models face +Y like characters.
/// @arg filename

function bbmodel_convert(fn)
{
	var map, elements, outliner, textures, resolution, outfn, name;
	map = json_load(fn)
	if (!ds_map_valid(map))
		return ""

	elements = map[?"elements"]
	outliner = map[?"outliner"]
	textures = map[?"textures"]
	resolution = map[?"resolution"]

	if (!ds_list_valid(elements) || !ds_list_valid(outliner))
	{
		ds_map_destroy(map)
		return ""
	}

	name = filename_new_ext(filename_name(fn), "")
	directory_create_lib(unzip_directory)
	outfn = unzip_directory + name + ".mimodel"

	// Groups are saved apart from the outliner since Blockbench 5
	bbmodel_group_map = ds_map_create()
	bbmodel_element_map = ds_map_create()
	bbmodel_name_map = ds_map_create()
	bbmodel_place_map = ds_map_create()

	if (ds_list_valid(map[?"groups"]))
	{
		var groups = map[?"groups"];
		for (var i = 0; i < ds_list_size(groups); i++)
		{
			var group = groups[|i];
			bbmodel_group_map[?value_get_string(group[?"uuid"], "")] = group
		}
	}

	// Load textures
	var resw, resh, texamount, maxscale;
	resw = 16
	resh = 16
	texamount = 0
	maxscale = 1
	bbmodel_texture = []
	bbmodel_texture_scale = []

	if (ds_map_valid(resolution))
	{
		resw = max(1, value_get_real(resolution[?"width"], 16))
		resh = max(1, value_get_real(resolution[?"height"], 16))
	}

	if (ds_list_valid(textures))
	{
		for (var i = 0; i < ds_list_size(textures); i++)
		{
			var texmap, texfn, source, comma, tex, scax, scay;
			texmap = textures[|i]
			texfn = unzip_directory + "bbmodel_texture.png"
			source = value_get_string(texmap[?"source"], "")
			comma = string_pos(",", source)
			tex = null

			if (comma > 0)
			{
				bbmodel_save_source(source, comma + 1, texfn)
				tex = texture_create(texfn, false, false)
			}

			scax = 1
			scay = 1
			if (tex != null)
			{
				var uvw, uvh;
				uvw = value_get_real(texmap[?"uv_width"], resw)
				uvh = value_get_real(texmap[?"uv_height"], resh)
				scax = texture_width(tex) / (uvw > 0 ? uvw : resw)
				scay = texture_height(tex) / (uvh > 0 ? uvh : resh)
				maxscale = max(maxscale, scax, scay)
			}

			bbmodel_texture[texamount] = tex
			bbmodel_texture_scale[texamount] = vec2(scax, scay)
			texamount++
		}
	}
	bbmodel_texture_amount = texamount

	// Only cubes can be used
	for (var i = 0; i < ds_list_size(elements); i++)
	{
		var element = elements[|i];
		if (value_get_string(element[?"type"], "cube") = "cube" && ds_list_valid(element[?"from"]) && ds_list_valid(element[?"to"]) && ds_map_valid(element[?"faces"]))
			bbmodel_element_map[?value_get_string(element[?"uuid"], string(i))] = element
	}

	// Find the smallest texture with a place for every cube
	var size = 32;
	while (size < 4096 && !bbmodel_pack(elements, size))
		size *= 2

	bbmodel_texture_zoom = clamp(ceil(maxscale), 1, max(1, 4096 div size))

	// Draw the texture
	draw_texture_start()
	bbmodel_surface = surface_create(size * bbmodel_texture_zoom, size * bbmodel_texture_zoom)
	surface_set_target(bbmodel_surface)
	{
		draw_clear_alpha(c_black, 0)
		gpu_set_blendmode_ext(bm_one, bm_zero)
		gpu_set_texfilter(false)
		for (var i = 0; i < ds_list_size(elements); i++)
		{
			var element, key;
			element = elements[|i]
			key = value_get_string(element[?"uuid"], string(i))
			if (!is_undefined(bbmodel_element_map[?key]))
				bbmodel_draw_element(element, bbmodel_place_map[?key])
		}
		gpu_set_blendmode(bm_normal)
	}
	surface_reset_target()
	draw_texture_done()
	surface_save_lib(bbmodel_surface, unzip_directory + name + ".png")
	surface_free(bbmodel_surface)

	// Write the model
	json_save_start(outfn)
	json_save_object_start()
	json_save_var("name", json_string_encode(name))
	json_save_var("texture", json_string_encode(name + ".png"))
	bbmodel_save_array("texture_size", [ size, size ])
	json_save_array_start("parts")
	bbmodel_save_children(outliner, vec3(0), true)
	json_save_array_done()
	json_save_object_done()
	json_save_done()

	for (var i = 0; i < texamount; i++)
		if (bbmodel_texture[i] != null)
			texture_free(bbmodel_texture[i])

	ds_map_destroy(bbmodel_group_map)
	ds_map_destroy(bbmodel_element_map)
	ds_map_destroy(bbmodel_name_map)
	ds_map_destroy(bbmodel_place_map)
	ds_map_destroy(map)

	return outfn
}
